import type { CheckDef } from '../../types';
import { onpageChecks } from './onpage';
import { technicalChecks } from './technical';
import { structuredChecks } from './structured';
import { geoChecks } from './geo';

export const allChecks: CheckDef[] = [
  ...onpageChecks, ...technicalChecks, ...structuredChecks, ...geoChecks,
];
