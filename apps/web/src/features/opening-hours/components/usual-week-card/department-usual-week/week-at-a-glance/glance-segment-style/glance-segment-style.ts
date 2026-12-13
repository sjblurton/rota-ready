import { type GlanceSegment } from '../week-glance-layout/week-glance-layout';

export const glanceSegmentClassName: Record<GlanceSegment['kind'], string> = {
  open: 'bg-primary',
  closeDown: 'border-2 border-dashed border-primary bg-primary/20',
};
