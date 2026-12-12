import type { AllocationListPage } from '../models/allocation.js';
import {
  listAllocations,
  type AllocationListFilters,
} from '../repositories/allocationRepository.js';

export function getAllocations(input: AllocationListFilters): Promise<AllocationListPage> {
  return listAllocations(input);
}
