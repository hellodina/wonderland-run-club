import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import {JoyTag, JoyTagDropper} from "./JoyTagDropper"

const WHITE = new vec4(1, 1, 1, 1)
const ORANGE = new vec4(1, 0.3216, 0, 1)
const MAGENTA = new vec4(0.85, 0.3, 0.82, 1) // lighter than #B319AB so it reads on the see-through display

/**
 * Teaches a first-time runner what to do, then gets out of the way.
 *  1. After the welcome: "Something made you smile? Pinch to tag it" (until the first tag).
 *  2. After each pinch: "Say what it is…" — listens ~4s, the words become the tag's label.
 *  3. Short confirmation, then nothing.
 * Floats just above eye line and lazily follows your head while visible.
 */
@component
export class TagGuide extends BaseScriptComponent {
  @input joyTagDropper: JoyTagDropper
  @input text: Text

  @input
  @hint("Editor testing only: pretend you said this after each pinch. Leave empty to use the real mic.")
  debugSpokenLabel: string = ""

  private static readonly HINT = "Something made you smile?\nPinch to tag it"
  private static readonly LISTEN_SEC = 4
  private static readonly CONFIRM_SEC = 1.6
  private static readonly DISTANCE = 120
  private static readonly HEIGHT = 8 // cm above eye line, so it never sits on top of a fresh marker

  private asr = require("LensStudio:AsrModule") as AsrModule
  private state: "waiting" | "hint" | "listening" | "confirm" | "idle" = "waiting"
  private listeningTag: JoyTag | null = null
  private heard = ""
  private timer: DelayedCallbackEvent
  private cam: Transform
  private me: Transform

  onAwake(): void {
    this.text.enabled = false
    this.createEvent("OnStartEvent").bind(() => {
      this.cam = WorldCameraFinderProvider.getInstance().getComponent().getTransform()
      this.me = this.getSceneObject().getTransform()
      this.timer = this.createEvent("DelayedCallbackEvent")
      this.timer.bind(() => this.onTimer())
      this.joyTagDropper.onTagDropped.add((tag) => this.startListening(tag))
    })
    this.createEvent("UpdateEvent").bind(() => this.update())
  }

  private update(): void {
    if (!this.cam) return
    // Show the hint once the welcome is gone and nothing has been tagged yet.
    if (this.state === "waiting" && this.joyTagDropper.dropsEnabled) {
      if (this.joyTagDropper.tags.length === 0) this.show(TagGuide.HINT, WHITE, "hint")
      else this.state = "idle"
    }
    if (this.text.enabled) this.follow(getDeltaTime())
  }

  private startListening(tag: JoyTag): void {
    this.listeningTag = tag
    this.heard = ""
    this.show("Say what it is…", MAGENTA, "listening")
    this.timer.reset(TagGuide.LISTEN_SEC)

    if (this.debugSpokenLabel && global.deviceInfoSystem.isEditor()) {
      const fake = this.createEvent("DelayedCallbackEvent")
      fake.bind(() => this.onSpeech(this.debugSpokenLabel, true))
      fake.reset(1.0)
      return
    }
    const opts = AsrModule.AsrTranscriptionOptions.create()
    opts.mode = AsrModule.AsrMode.HighSpeed
    opts.silenceUntilTerminationMs = 800
    opts.onTranscriptionUpdateEvent.add((e) => this.onSpeech(e.text, e.isFinal))
    opts.onTranscriptionErrorEvent.add((code) => {
      print(`TagGuide: voice unavailable (code ${code}); tag kept without a label`)
      this.finishListening()
    })
    this.asr.startTranscribing(opts)
  }

  private onSpeech(raw: string, isFinal: boolean): void {
    if (this.state !== "listening") return
    const words = raw.trim().replace(/[.!?,]+$/, "").slice(0, 28)
    if (!words) return
    this.heard = words
    this.text.text = `“${words}”`
    if (isFinal) this.finishListening()
  }

  private finishListening(): void {
    if (this.state !== "listening") return
    this.asr.stopTranscribing().catch(() => {})
    const tag = this.listeningTag
    if (tag && this.heard) {
      this.joyTagDropper.setLabel(tag.id, this.heard)
      this.show(`Tagged: ${this.heard}`, ORANGE, "confirm")
    } else {
      this.show("Tagged!", ORANGE, "confirm")
    }
    this.timer.reset(TagGuide.CONFIRM_SEC)
  }

  private onTimer(): void {
    if (this.state === "listening") this.finishListening()
    else if (this.state === "confirm") {
      this.text.enabled = false
      this.state = "idle"
    }
  }

  private show(msg: string, color: vec4, state: TagGuide["state"]): void {
    const wasHidden = !this.text.enabled
    this.state = state
    this.text.text = msg
    this.text.textFill.color = color
    this.text.enabled = true
    if (wasHidden) this.follow(-1) // snap into place the first time
  }

  /** Lazy follow: stays low in view, catches up smoothly when you turn. dt<0 = snap. */
  private follow(dt: number): void {
    const fwd = this.cam.back
    const flat = new vec3(fwd.x, 0, fwd.z).normalize()
    const target = this.cam
      .getWorldPosition()
      .add(flat.uniformScale(TagGuide.DISTANCE))
      .add(new vec3(0, TagGuide.HEIGHT, 0))
    const k = dt < 0 ? 1 : Math.min(1, dt * 4)
    this.me.setWorldPosition(vec3.lerp(this.me.getWorldPosition(), target, k))
    const look = quat.lookAt(flat.uniformScale(-1), vec3.up())
    this.me.setWorldRotation(quat.slerp(this.me.getWorldRotation(), look, k))
  }
}
