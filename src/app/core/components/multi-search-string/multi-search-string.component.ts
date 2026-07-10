import { Component, Input } from '@angular/core';
import { DividerModule } from 'primeng/divider';
import { SearchStringComponent } from '../search-string/search-string.component';
import { SearchStringConfig } from '../search-strings-dialog/search-strings-dialog.component';

@Component({
  selector: 'app-multi-search-string',
  standalone: true,
  imports: [SearchStringComponent, DividerModule],
  templateUrl: './multi-search-string.component.html',
  styleUrl: './multi-search-string.component.scss',
})
export class MultiSearchStringComponent {
  @Input() configs!: SearchStringConfig[];
  @Input() groupName!: string;
}
