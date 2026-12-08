import { setupCamera } from '../../game/hidpi';
import { makeButton, textStyle } from '../../game/ui';
import { FormatScene } from '../../game/levelFlow';

/** Placeholder: skips straight to the spelling prompt until the real workshop format lands. */
export class WorkshopScene extends FormatScene {
  constructor() {
    super('FormatWorkshop');
  }

  protected buildFormat(): void {
    setupCamera(this).setBackgroundColor('#f7edff');
    this.add.text(480, 200, this.level.title, textStyle(40)).setOrigin(0.5);
    makeButton(this, 480, 320, 260, 70, 'Begin ▶', () => void this.finishWithSpelling(), { color: 0x7445c5, fontSize: 28 });
  }

  debugSolve(): void {
    void this.finishWithSpelling();
  }
}
