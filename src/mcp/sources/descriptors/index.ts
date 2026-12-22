import { placesDescriptors } from '@/mcp/sources/descriptors/places';
import { environmentDescriptors } from '@/mcp/sources/descriptors/environment';
import { governmentDescriptors } from '@/mcp/sources/descriptors/government';
import { servicesDescriptors } from '@/mcp/sources/descriptors/services';

/** Catalogue order is intentional and determines discovery tie breaks. */
export const descriptors = [
  ...placesDescriptors,
  ...environmentDescriptors,
  ...governmentDescriptors,
  ...servicesDescriptors,
];
