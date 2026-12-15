'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import type { Locale } from '@/types/ocr';
import { vi, type I18nKey } from './vi';
import { en } from './en';

export type { I18nKey };

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: I18nKey) => string;
}

const dictionaries = { vi, en } as const;

const I18nContext = createContext<I18nContextValue>({
  locale: 'vi',
  setLocale: () => {},
  t: (key) => vi[key],
});

export function I18nProvider({
  children,
  initialLocale = 'vi',
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  const t = useCallback(
    (key: I18nKey) => dictionaries[locale][key] ?? vi[key],
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
