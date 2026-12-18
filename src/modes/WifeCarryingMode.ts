import { BaseMode } from './BaseMode'

// The engine supplies the passenger's balance and mouse in a shared race.
export class WifeCarryingMode extends BaseMode {
  constructor(coop: boolean) {
    super()
    this.pace = coop ? 5.55 : 5.25
    this.load = coop ? 1.28 : 1
  }
}
