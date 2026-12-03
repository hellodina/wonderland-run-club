require("LensStudio:RawLocationModule") // declares the location permission

import {InteractionManager} from "InteractionKit.lspkg/Core/InteractionManager/InteractionManager"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import animate from "InteractionKit.lspkg/Utils/animate"
import Event from "InteractionKit.lspkg/Utils/Event"

const LABEL_FONT = requireAsset("../Fonts/Big Shoulders.ttf") as Font

/** One dropped joy tag. GPS fields are null if no fix was available yet. */
export type JoyTag = {
  id: number
  timeMs: number
  latitude: number | null
  longitude: number | null
  accuracyM: number | null
  worldPosition: vec3
  /** What the runner said after pinching ("flying"), or null if they said nothing. */
  label: string | null
}

/**
 * T2: pinch anywhere in open space (not on a button) to drop a joy tag.
 * Records the runner's GPS position and spawns a neon marker just ahead of them.
 */
@component
export class JoyTagDropper extends BaseScriptComponent {
  @input markerPrefab: ObjectPrefab

  @input
  @hint("How far ahead of you the marker appears (cm)")
  dropDistance: number = 100

  @input
  @hint("Marker height relative to your eyes (cm, negative = lower)")
  dropHeight: number = -25

  @input
  @hint("Seconds to ignore pinches after a drop, so one pinch = one tag")
  cooldownSec: number = 1.5

  public readonly onTagDropped = new Event<JoyTag>()
  public readonly tags: JoyTag[] = []
  /** Set false to pause drops (e.g. while the welcome screen shows). */
  public dropsEnabled = true

  private locationService: LocationService
  private lastFix: GeoPosition | null = null
  private pollEvent: DelayedCallbackEvent
  private lastDropTime = -999
  private markers: SceneObject[] = []

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => {
      this.setupLocation()
      this.setupPinch()
    })
  }

  private setupLocation(): void {
    this.locationService = GeoLocation.createLocationService()
    this.locationService.accuracy = GeoLocationAccuracy.Navigation
    this.pollEvent = this.createEvent("DelayedCallbackEvent")
    this.pollEvent.bind(() => this.pollLocation())
    this.pollEvent.reset(0)
  }

  private pollLocation(): void {
    this.locationService.getCurrentPosition(
      (pos) => {
        this.lastFix = pos
        this.pollEvent.reset(2.0)
      },
      (err) => {
        this.pollEvent.reset(2.0)
      }
    )
  }

  private setupPinch(): void {
    // Hands on Specs, mouse in the Lens Studio preview: same event either way.
    const interactors = InteractionManager.getInstance().getInteractorsByType(InteractorInputType.All)
    for (const interactor of interactors) {
      interactor.onTriggerStart.add((target: Interactable | null) => {
        if (target) return // pinching a button/UI, not dropping a tag
        this.dropTag()
      })
    }
    print(`JoyTagDropper: listening on ${interactors.length} interactors`)
  }

  private dropTag(): void {
    if (!this.dropsEnabled) return
    const now = getTime()
    if (now - this.lastDropTime < this.cooldownSec) return
    this.lastDropTime = now

    const cam = WorldCameraFinderProvider.getInstance().getComponent().getTransform()
    const camPos = cam.getWorldPosition()
    // Camera looks down -Z: "back" is forward in Lens Studio. Flatten so tilt doesn't matter.
    const fwd = cam.back
    const flat = new vec3(fwd.x, 0, fwd.z).normalize()
    const pos = camPos.add(flat.uniformScale(this.dropDistance)).add(new vec3(0, this.dropHeight, 0))

    const marker = this.markerPrefab.instantiate(null)
    const t = marker.getTransform()
    t.setWorldPosition(pos)
    // Face the runner (yaw only)
    t.setWorldRotation(quat.lookAt(flat.uniformScale(-1), vec3.up()))
    const baseScale = t.getLocalScale()
    animate({
      duration: 0.35,
      easing: "ease-out-back",
      update: (k: number) => t.setLocalScale(baseScale.uniformScale(Math.max(k, 0.001))),
    })

    const tag: JoyTag = {
      id: this.tags.length + 1,
      timeMs: Date.now(),
      latitude: this.lastFix ? this.lastFix.latitude : null,
      longitude: this.lastFix ? this.lastFix.longitude : null,
      accuracyM: this.lastFix ? this.lastFix.horizontalAccuracy : null,
      worldPosition: pos,
      label: null,
    }
    this.tags.push(tag)
    this.markers.push(marker)
    this.onTagDropped.invoke(tag)
    const gps = tag.latitude !== null ? `${tag.latitude.toFixed(5)}, ${tag.longitude.toFixed(5)} (±${tag.accuracyM.toFixed(0)}m)` : "no GPS fix yet"
    print(`JoyTag #${tag.id} dropped at ${gps}`)
  }

  /** Name a dropped tag and float its label just above the marker. */
  public setLabel(id: number, label: string): void {
    const tag = this.tags[id - 1]
    const marker = this.markers[id - 1]
    if (!tag || !marker) return
    tag.label = label
    const obj = global.scene.createSceneObject("Label")
    obj.setParent(marker)
    obj.getTransform().setLocalPosition(new vec3(0, 16, 0))
    const t = obj.createComponent("Component.Text") as Text
    t.font = LABEL_FONT
    t.size = 150
    t.text = label
    t.horizontalAlignment = HorizontalAlignment.Center
    t.textFill.color = new vec4(1, 0.3216, 0, 1)
    print(`JoyTag #${id} labeled "${label}"`)
  }
}
