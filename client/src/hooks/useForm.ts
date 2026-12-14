import { useState } from 'react';

/** Form state sederhana untuk modal tambah/edit. */
export function useForm<T extends Record<string, unknown>>(initialValues: T) {
  const [values, setValues] = useState<T>(initialValues);

  function setValue<K extends keyof T>(key: K, value: T[K]): void {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function reset(): void {
    setValues(initialValues);
  }

  function setValuesFrom(next: T): void {
    setValues(next);
  }

  return { values, setValue, setValuesFrom, reset };
}
