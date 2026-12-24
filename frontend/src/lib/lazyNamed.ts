import { lazy, type ComponentType } from 'react';

export function lazyNamed<T extends Record<string, unknown>>(
  loader: () => Promise<T>,
  name: keyof T & string,
): ComponentType {
  return lazy(async () => {
    const module = await loader();
    return { default: module[name] as ComponentType };
  });
}
