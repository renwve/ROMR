import { requireOptionalNativeModule } from 'expo';

type DisplayCornersModule = { getBottomCornerRadius(): number };

// Optional, so a dev build made before this module was added still runs (its
// corners are then treated as square).
const DisplayCorners = requireOptionalNativeModule<DisplayCornersModule>('DisplayCorners');

// The radius of the screen's own bottom corners, in points: 0 when the phone
// doesn't report one (or on iOS and web, which this module doesn't cover).
export function getBottomCornerRadius(): number {
  try {
    return DisplayCorners?.getBottomCornerRadius() ?? 0;
  } catch {
    return 0;
  }
}
