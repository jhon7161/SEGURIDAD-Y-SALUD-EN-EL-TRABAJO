// Generado desde standardDefinitions.generated.ts. No editar a mano.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { StandardComponentProps } from './standardComponentTypes';

export type StandardComponentRegistry = Record<
  string,
  LazyExoticComponent<ComponentType<StandardComponentProps>>
>;

export const standardComponents: StandardComponentRegistry = {
  '1.1.1': lazy(() =>
    import('./components/Standard111Responsible').then((module) => ({
      default: module.Standard111Responsible,
    })),
  ),
  '1.1.2': lazy(() =>
    import('./components/Standard112').then((module) => ({
      default: module.Standard112,
    })),
  ),
  '1.1.3': lazy(() =>
    import('./components/Standard113Resources').then((module) => ({
      default: module.Standard113Resources,
    })),
  ),
  '1.1.4': lazy(() =>
    import('./components/Standard114').then((module) => ({
      default: module.Standard114,
    })),
  ),
  '1.1.5': lazy(() =>
    import('./components/Standard115HighRisk').then((module) => ({
      default: module.Standard115HighRisk,
    })),
  ),
  '1.1.6': lazy(() =>
    import('./components/Standard116').then((module) => ({
      default: module.Standard116,
    })),
  ),
  '1.1.7': lazy(() =>
    import('./components/Standard117').then((module) => ({
      default: module.Standard117,
    })),
  ),
  '1.1.8': lazy(() =>
    import('./components/Standard118').then((module) => ({
      default: module.Standard118,
    })),
  ),
  '1.2.1': lazy(() =>
    import('./components/Standard121').then((module) => ({
      default: module.Standard121,
    })),
  ),
  '1.2.2': lazy(() =>
    import('./components/Standard122').then((module) => ({
      default: module.Standard122,
    })),
  ),
  '1.2.3': lazy(() =>
    import('./components/Standard123').then((module) => ({
      default: module.Standard123,
    })),
  ),
  '2.1.1': lazy(() =>
    import('./components/Standard211').then((module) => ({
      default: module.Standard211,
    })),
  ),
  '2.2.1': lazy(() =>
    import('./components/Standard221').then((module) => ({
      default: module.Standard221,
    })),
  ),
  '2.3.1': lazy(() =>
    import('./components/Standard231').then((module) => ({
      default: module.Standard231,
    })),
  ),
  '2.4.1': lazy(() =>
    import('./components/Standard241').then((module) => ({
      default: module.Standard241,
    })),
  ),
  '2.5.1': lazy(() =>
    import('./components/Standard251').then((module) => ({
      default: module.Standard251,
    })),
  ),
  '2.6.1': lazy(() =>
    import('./components/Standard261').then((module) => ({
      default: module.Standard261,
    })),
  ),
  '2.7.1': lazy(() =>
    import('./components/Standard271').then((module) => ({
      default: module.Standard271,
    })),
  ),
  '2.8.1': lazy(() =>
    import('./components/Standard281').then((module) => ({
      default: module.Standard281,
    })),
  ),
  '2.9.1': lazy(() =>
    import('./components/Standard291').then((module) => ({
      default: module.Standard291,
    })),
  ),
  '2.10.1': lazy(() =>
    import('./components/Standard2101').then((module) => ({
      default: module.Standard2101,
    })),
  ),
  '2.11.1': lazy(() =>
    import('./components/Standard2111').then((module) => ({
      default: module.Standard2111,
    })),
  ),
  '3.1.1': lazy(() =>
    import('./components/Standard311').then((module) => ({
      default: module.Standard311,
    })),
  ),
  '3.1.2': lazy(() =>
    import('./components/Standard312').then((module) => ({
      default: module.Standard312,
    })),
  ),
  '3.1.3': lazy(() =>
    import('./components/Standard313').then((module) => ({
      default: module.Standard313,
    })),
  ),
  '3.1.4': lazy(() =>
    import('./components/Standard314').then((module) => ({
      default: module.Standard314,
    })),
  ),
  '3.1.5': lazy(() =>
    import('./components/Standard315').then((module) => ({
      default: module.Standard315,
    })),
  ),
  '3.1.6': lazy(() =>
    import('./components/Standard316').then((module) => ({
      default: module.Standard316,
    })),
  ),
  '3.1.7': lazy(() =>
    import('./components/Standard317').then((module) => ({
      default: module.Standard317,
    })),
  ),
  '3.1.8': lazy(() =>
    import('./components/Standard318').then((module) => ({
      default: module.Standard318,
    })),
  ),
  '3.1.9': lazy(() =>
    import('./components/Standard319').then((module) => ({
      default: module.Standard319,
    })),
  ),
  '3.2.1': lazy(() =>
    import('./components/Standard321').then((module) => ({
      default: module.Standard321,
    })),
  ),
  '3.2.2': lazy(() =>
    import('./components/Standard322').then((module) => ({
      default: module.Standard322,
    })),
  ),
  '3.2.3': lazy(() =>
    import('./components/Standard323').then((module) => ({
      default: module.Standard323,
    })),
  ),
  '3.3.1': lazy(() =>
    import('./components/Standard331').then((module) => ({
      default: module.Standard331,
    })),
  ),
  '3.3.2': lazy(() =>
    import('./components/Standard332').then((module) => ({
      default: module.Standard332,
    })),
  ),
  '3.3.3': lazy(() =>
    import('./components/Standard333').then((module) => ({
      default: module.Standard333,
    })),
  ),
  '3.3.4': lazy(() =>
    import('./components/Standard334').then((module) => ({
      default: module.Standard334,
    })),
  ),
  '3.3.5': lazy(() =>
    import('./components/Standard335').then((module) => ({
      default: module.Standard335,
    })),
  ),
  '3.3.6': lazy(() =>
    import('./components/Standard336').then((module) => ({
      default: module.Standard336,
    })),
  ),
  '4.1.1': lazy(() =>
    import('./components/Standard411').then((module) => ({
      default: module.Standard411,
    })),
  ),
  '4.1.2': lazy(() =>
    import('./components/Standard412').then((module) => ({
      default: module.Standard412,
    })),
  ),
  '4.1.3': lazy(() =>
    import('./components/Standard413').then((module) => ({
      default: module.Standard413,
    })),
  ),
  '4.1.4': lazy(() =>
    import('./components/Standard414').then((module) => ({
      default: module.Standard414,
    })),
  ),
  '4.2.1': lazy(() =>
    import('./components/Standard421').then((module) => ({
      default: module.Standard421,
    })),
  ),
  '4.2.2': lazy(() =>
    import('./components/Standard422').then((module) => ({
      default: module.Standard422,
    })),
  ),
  '4.2.3': lazy(() =>
    import('./components/Standard423').then((module) => ({
      default: module.Standard423,
    })),
  ),
  '4.2.4': lazy(() =>
    import('./components/Standard424').then((module) => ({
      default: module.Standard424,
    })),
  ),
  '4.2.5': lazy(() =>
    import('./components/Standard425').then((module) => ({
      default: module.Standard425,
    })),
  ),
  '4.2.6': lazy(() =>
    import('./components/Standard426').then((module) => ({
      default: module.Standard426,
    })),
  ),
  '5.1.1': lazy(() =>
    import('./components/Standard511').then((module) => ({
      default: module.Standard511,
    })),
  ),
  '5.1.2': lazy(() =>
    import('./components/Standard512').then((module) => ({
      default: module.Standard512,
    })),
  ),
  '6.1.1': lazy(() =>
    import('./components/Standard611').then((module) => ({
      default: module.Standard611,
    })),
  ),
  '6.1.2': lazy(() =>
    import('./components/Standard612').then((module) => ({
      default: module.Standard612,
    })),
  ),
  '6.1.3': lazy(() =>
    import('./components/Standard613').then((module) => ({
      default: module.Standard613,
    })),
  ),
  '6.1.4': lazy(() =>
    import('./components/Standard614').then((module) => ({
      default: module.Standard614,
    })),
  ),
  '7.1.1': lazy(() =>
    import('./components/Standard711').then((module) => ({
      default: module.Standard711,
    })),
  ),
  '7.1.2': lazy(() =>
    import('./components/Standard712').then((module) => ({
      default: module.Standard712,
    })),
  ),
  '7.1.3': lazy(() =>
    import('./components/Standard713').then((module) => ({
      default: module.Standard713,
    })),
  ),
  '7.1.4': lazy(() =>
    import('./components/Standard714').then((module) => ({
      default: module.Standard714,
    })),
  ),
};

export function getStandardComponent(code: string) {
  return standardComponents[code] ?? null;
}
