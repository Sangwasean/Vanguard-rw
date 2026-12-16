import { Bricolage_Grotesque, Figtree } from 'next/font/google';

/** The brand typefaces, shared by the root layout and the pages that render their own document (404, crash). */
export const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

export const body = Figtree({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

export const fontVariables = `${display.variable} ${body.variable}`;
