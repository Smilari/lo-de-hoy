import { fold } from './capture/parse';

/**
 * Built-in first-step hints: the kind of task is guessed from its words, and the UI
 * shows that kind's hints (translated). Used when no AI is available, and as a fallback.
 */
export const HINT_KINDS = [
  'call',
  'message',
  'write',
  'pay',
  'buy',
  'tidy',
  'study',
  'book',
  'fix',
  'generic',
] as const;
export type HintKind = (typeof HINT_KINDS)[number];

type Language = 'en' | 'es';

/** Word stems per kind, matched at the start of a word in folded (accent-free) text. */
const STEMS: Readonly<Record<Language, readonly (readonly [HintKind, readonly string[]])[]>> = {
  en: [
    ['call', ['call', 'phone', 'ring']],
    ['message', ['email', 'mail', 'message', 'reply', 'text', 'answer']],
    ['write', ['write', 'draft', 'report', 'essay', 'post', 'letter']],
    ['pay', ['pay', 'bill', 'rent', 'transfer', 'invoice', 'tax']],
    ['buy', ['buy', 'order', 'shop']],
    ['tidy', ['clean', 'tidy', 'organi', 'wash', 'sort', 'declutter']],
    ['study', ['study', 'learn', 'read', 'review', 'practice', 'course']],
    ['book', ['book', 'schedule', 'appointment', 'reserve']],
    ['fix', ['fix', 'repair', 'replace', 'install']],
  ],
  es: [
    ['call', ['llamar', 'telefon']],
    ['message', ['mail', 'correo', 'mensaje', 'responder', 'contestar', 'escribirle', 'whatsapp']],
    ['write', ['escribir', 'redactar', 'informe', 'carta', 'nota']],
    ['pay', ['pagar', 'pago', 'abonar', 'transferir', 'factura', 'cuota', 'alquiler', 'impuesto']],
    ['buy', ['comprar', 'pedir', 'encargar']],
    ['tidy', ['limpiar', 'ordenar', 'lavar', 'organizar', 'acomodar']],
    ['study', ['estudiar', 'aprender', 'leer', 'repasar', 'practicar', 'curso']],
    ['book', ['turno', 'reservar', 'agendar', 'cita']],
    ['fix', ['arreglar', 'reparar', 'cambiar', 'instalar']],
  ],
};

export function hintKind(title: string, language: Language): HintKind {
  const words = fold(title)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  for (const [kind, stems] of STEMS[language]) {
    if (words.some((word) => stems.some((stem) => word.startsWith(stem)))) return kind;
  }
  return 'generic';
}
