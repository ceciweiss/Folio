import type { Block } from '../types';
import { uid } from './books';

// Page templates for "Add a page". Modelled on what creators use in workbook-style
// ebooks (Canva workbook pages, Designrr worksheet elements): text, chapter,
// image, quote, checklist, reflection questions, week planner.

export type PageTemplate = 'text' | 'chapter' | 'image' | 'quote' | 'checklist' | 'questions' | 'week';

export const PAGE_TEMPLATES: Array<{ key: PageTemplate; name: string; text: string }> = [
  { key: 'text', name: 'Text', text: 'A heading and a few paragraphs' },
  { key: 'chapter', name: 'New chapter', text: 'An opener page and room to write' },
  { key: 'image', name: 'Image', text: 'A full picture with a caption' },
  { key: 'quote', name: 'Quote', text: 'One line, set large' },
  { key: 'checklist', name: 'Checklist', text: 'Steps readers tick off' },
  { key: 'questions', name: 'Reflection', text: 'Questions with space to write' },
  { key: 'week', name: 'Week planner', text: 'Seven days, one line each' },
];

const id = () => uid('b');

export function templateBlocks(t: Exclude<PageTemplate, 'chapter'>): Block[] {
  const body: Block[] =
    t === 'text'
      ? [{ id: id(), type: 'h3', text: '' }, { id: id(), type: 'p', text: '' }]
      : t === 'image'
        ? [{ id: id(), type: 'image', caption: '' }]
        : t === 'quote'
          ? [{ id: id(), type: 'bigquote', text: '' }]
          : t === 'checklist'
            ? [{ id: id(), type: 'checklist', title: '', items: ['', '', '', ''] }]
            : t === 'questions'
              ? [{ id: id(), type: 'questions', items: ['', '', ''] }]
              : [{ id: id(), type: 'week', title: '' }];
  return [{ id: id(), type: 'pagebreak' }, ...body, { id: id(), type: 'pagebreak' }];
}

/** Downscale an uploaded image so it stays light in storage and in the PDF. */
export function readImage(file: File, max = 1100): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('read'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(file);
  });
}
