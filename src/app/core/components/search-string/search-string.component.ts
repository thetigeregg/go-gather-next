import { Component, Input } from '@angular/core';
import { ClipboardModule } from '@angular/cdk/clipboard';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { PanelModule } from 'primeng/panel';
import { AccordionModule } from 'primeng/accordion';
import { SearchStringConfig } from '../search-strings-dialog/search-strings-dialog.component';

@Component({
  selector: 'app-search-string',
  standalone: true,
  imports: [
    ClipboardModule,
    ButtonModule,
    DialogModule,
    ToastModule,
    InputTextareaModule,
    PanelModule,
    AccordionModule,
  ],
  providers: [MessageService],
  templateUrl: './search-string.component.html',
  styleUrl: './search-string.component.scss',
})
export class SearchStringComponent {
  @Input() config!: SearchStringConfig;
  expanded = false;

  constructor(private messageService: MessageService) {}

  showCopyToast(): void {
    this.messageService.add({
      key: 'copy',
      severity: 'success',
      summary: 'Copied!',
      sticky: true,
    });

    setTimeout(() => this.messageService.clear('copy'), 1000);
  }

  accordionChange(activeIndex: number | number[]): void {
    this.expanded = activeIndex === 0;
  }
}
