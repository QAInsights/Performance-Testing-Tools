import {
  Activity,
  ArrowLeftRight,
  BadgeCheck,
  BookOpen,
  ChartColumn,
  CircleAlert,
  CircleSlash,
  ClipboardCheck,
  CodeXml,
  Cpu,
  ExternalLink,
  FileText,
  Gauge,
  Info,
  Layers,
  Library,
  Link,
  MessageCircleQuestion,
  Receipt,
  Scale,
  Sparkles,
  Tag,
  Target,
  Terminal,
  ThumbsUp,
  Users,
} from 'lucide-static';

export type LucideName =
  | 'activity'
  | 'arrow-left-right'
  | 'badge-check'
  | 'book-open'
  | 'chart-column'
  | 'circle-alert'
  | 'circle-slash'
  | 'clipboard-check'
  | 'code-xml'
  | 'cpu'
  | 'external-link'
  | 'file-text'
  | 'gauge'
  | 'info'
  | 'layers'
  | 'library'
  | 'link'
  | 'message-circle-question'
  | 'receipt'
  | 'scale'
  | 'sparkles'
  | 'tag'
  | 'target'
  | 'terminal'
  | 'thumbs-up'
  | 'users';

const icons: Record<LucideName, string> = {
  activity: Activity,
  'arrow-left-right': ArrowLeftRight,
  'badge-check': BadgeCheck,
  'book-open': BookOpen,
  'chart-column': ChartColumn,
  'circle-alert': CircleAlert,
  'circle-slash': CircleSlash,
  'clipboard-check': ClipboardCheck,
  'code-xml': CodeXml,
  cpu: Cpu,
  'external-link': ExternalLink,
  'file-text': FileText,
  gauge: Gauge,
  info: Info,
  layers: Layers,
  library: Library,
  link: Link,
  'message-circle-question': MessageCircleQuestion,
  receipt: Receipt,
  scale: Scale,
  sparkles: Sparkles,
  tag: Tag,
  target: Target,
  terminal: Terminal,
  'thumbs-up': ThumbsUp,
  users: Users,
};

export function lucide(name: LucideName, size = 20): string {
  return icons[name].replace(/<svg\b([^>]*)>/, (_match, attributes: string) => {
    const sizedAttributes = attributes.replace(
      /\s+(?:width|height|stroke-width|aria-hidden|focusable)="[^"]*"/g,
      '',
    );
    return `<svg${sizedAttributes} width="${size}" height="${size}" stroke-width="1.75" aria-hidden="true" focusable="false">`;
  });
}
