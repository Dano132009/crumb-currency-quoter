import { queryOptions } from '@tanstack/react-query';
import { getCatalog } from './quotation.functions';
export const catalogOptions = () => queryOptions({ queryKey: ['catalog'], queryFn: () => getCatalog(), staleTime: 60000 });
