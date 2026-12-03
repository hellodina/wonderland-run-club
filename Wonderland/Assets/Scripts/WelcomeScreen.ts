import {InteractionManager} from "InteractionKit.lspkg/Core/InteractionManager/InteractionManager"
import {InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import animate from "InteractionKit.lspkg/Utils/animate"
import {JoyTagDropper} from "./JoyTagDropper"

/**
 * Arrival ritual: brand title floats in front of the runner for a few seconds,
 * then fades away. Any pinch skips it. Tag drops are paused while it shows.
 */
@component
export class WelcomeScreen extends BaseScriptComponent {
  @input
  @hint("Parent object holding the title + tagline text")
  root: SceneObject

  @input title: Text
  @input tagline: Text

  @input
  @allowUndefined
  joyTagDropper: JoyTagDropper

  @input
  @hint("Seconds the welcome stays before fading")
  holdSec: number = 2.5

  @input fadeSec: number = 0.5

  @input
  @hint("Distance in front of the runner (cm)")
  distance: number = 150

  private finished = false

  onAwake(): void {
    if (this.joyTagDropper) this.joyTagDropper.dropsEnabled = false
    this.createEvent("OnStartEvent").bind(() => {
      this.placeInFront()
      this.setAlpha(1)
      const hold = this.createEvent("DelayedCallbackEvent")
      hold.bind(() => this.finish())
      hold.reset(this.holdSec)
      for (const i of InteractionManager.getInstance().getInteractorsByType(InteractorInputType.All)) {
        i.onTriggerStart.add(() => this.finish())
      }
    })
  }

  private placeInFront(): void {
    const cam = WorldCameraFinderProvider.getInstance().getComponent().getTransform()
    const fwd = cam.back
    const flat = new vec3(fwd.x, 0, fwd.z).normalize()
    const t = this.root.getTransform()
    t.setWorldPosition(cam.getWorldPosition().add(flat.uniformScale(this.distance)))
    t.setWorldRotation(quat.lookAt(flat.uniformScale(-1), vec3.up()))
  }

  private finish(): void {
    if (this.finished) return
    this.finished = true
    print(`WelcomeScreen: fading at t=${getTime().toFixed(2)}s`)
    animate({
      duration: this.fadeSec,
      easing: "ease-in-quad",
      update: (k: number) => this.setAlpha(1 - k),
      ended: () => {
        // Re-enable drops a beat later so the skip-pinch itself doesn't drop a tag.
        // Disable root inside the callback: this script lives on root, and a
        // disabled object's delayed events never fire.
        const resume = this.createEvent("DelayedCallbackEvent")
        resume.bind(() => {
          if (this.joyTagDropper) this.joyTagDropper.dropsEnabled = true
          print("WelcomeScreen: done, drops enabled")
          this.root.enabled = false
        })
        resume.reset(0.3)
      },
    })
  }

  private setAlpha(a: number): void {
    for (const txt of [this.title, this.tagline]) {
      if (!txt) continue
      const c = txt.textFill.color
      txt.textFill.color = new vec4(c.x, c.y, c.z, a)
    }
  }
}
