import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChipsModule } from 'primeng/chips';
import { DialogModule } from 'primeng/dialog';
import { UserDataService } from '../../services/user-data.service';

@Component({
  selector: 'app-excluded-patterns-dialog',
  standalone: true,
  imports: [DialogModule, ChipsModule, FormsModule],
  templateUrl: './excluded-patterns-dialog.component.html',
  styleUrl: './excluded-patterns-dialog.component.scss',
})
export class ExcludedPatternsDialogComponent {
  private _visible = false;

  @Input() set visible(newVisible: boolean) {
    if (newVisible) {
      this.patterns = [...this.userDataService.getUserSettings().excludedNamePatterns];
    }

    this._visible = newVisible;
  }

  get visible(): boolean {
    return this._visible;
  }

  @Output() hide = new EventEmitter<void>();

  patterns: string[] = [];

  constructor(private userDataService: UserDataService) {}

  patternsChanged(): void {
    this.userDataService.updateUserSettings({ excludedNamePatterns: this.patterns });
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}
