import type { en } from './locales/en';

/** Plural forms keyed by Intl.PluralRules category. Locales use the ones their language needs. */
export interface PluralForms {
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
}

type IsPlural<T> = T extends { readonly other: string } ? true : false;

/** The shape every locale must match: English's keys, with any string values. */
type Shape<T> = {
  readonly [K in keyof T]: T[K] extends string
    ? string
    : IsPlural<T[K]> extends true
      ? PluralForms
      : Shape<T[K]>;
};

export type Messages = Shape<typeof en>;

type Paths<T, Leaf, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? Leaf extends 'text'
      ? `${Prefix}${K}`
      : never
    : IsPlural<T[K]> extends true
      ? Leaf extends 'plural'
        ? `${Prefix}${K}`
        : never
      : Paths<T[K], Leaf, `${Prefix}${K}.`>;
}[keyof T & string];

/** Keys of plain messages, e.g. "app.tagline". */
export type MessageKey = Paths<typeof en, 'text'>;

/** Keys of plural messages, e.g. "tasks.count". */
export type PluralKey = Paths<typeof en, 'plural'>;

export type Params = Readonly<Record<string, string | number>>;
