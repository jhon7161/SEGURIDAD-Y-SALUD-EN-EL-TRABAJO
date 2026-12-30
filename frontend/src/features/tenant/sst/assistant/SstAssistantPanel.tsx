import { currentYear } from '../../../../lib/year';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { canonicalAppPath } from '../../../../lib/canonicalAppPath';
import { useAppSelector } from '../../../../app/hooks';
import { findModuleForPath } from './appKnowledge';
import { answerQuestion, suggestedQuestionsForContext } from './engine';
import type {
  AssistantAnswer,
  AssistantLink,
  AssistantMessage,
  AssistantSection,
  AssistantUserMessage,
  AssistantBotMessage,
} from './types';
import { useSstAssistantContext } from './useSstAssistantContext';

const STORAGE_PREFIX = 'vamostio:sst-assistant:v1';
const MAX_QUESTION_LENGTH = 600;

function nowIso(): string {
  return new Date().toISOString();
}

interface SstAssistantPanelProps {
  pathname: string;
  search: string;
  onClose: () => void;
}

function storageKey(tenantId: string, userId: string): string {
  return `${STORAGE_PREFIX}:${tenantId}:${userId}`;
}

function isUserMessage(value: unknown): value is AssistantUserMessage {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    (value as { role?: unknown }).role === 'user' &&
    typeof (value as { text?: unknown }).text === 'string'
  );
}

function isBotMessage(value: unknown): value is AssistantBotMessage {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    (value as { role?: unknown }).role === 'assistant' &&
    Boolean((value as { answer?: unknown }).answer) &&
    typeof (value as { answer?: { title?: unknown } }).answer?.title === 'string' &&
    Array.isArray((value as { answer?: { sections?: unknown } }).answer?.sections)
  );
}

function loadMessages(key: string): AssistantMessage[] | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const messages = parsed.filter(
      (item): item is AssistantMessage => isUserMessage(item) || isBotMessage(item),
    );
    return messages.length === parsed.length && messages.length > 0 ? messages : null;
  } catch {
    return null;
  }
}

function saveMessages(key: string, messages: AssistantMessage[]): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(messages.slice(-40)));
  } catch {
    // El historial de sesión es opcional; si falla, la conversación sigue en memoria.
  }
}

function welcomeMessage(pathname: string, search: string): AssistantBotMessage {
  return {
    id: `welcome-${Date.now().toString(36)}`,
    role: 'assistant',
    at: nowIso(),
    answer: answerQuestion('', { pathname, search }),
  };
}

function answerId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function parseYear(search: string): number {
  const requested = Number(new URLSearchParams(search).get('year'));
  if (
    Number.isInteger(requested) &&
    requested >= 2020 &&
    requested <= 2100
  ) {
    return requested;
  }
  return currentYear;
}

function confidenceLabel(confidence: AssistantAnswer['confidence']): string {
  if (confidence === 'alta') return 'Respuesta verificada';
  if (confidence === 'media') return 'Revisa la fuente';
  return 'Orientativa';
}

function answerToText(answer: AssistantAnswer): string {
  const lines: string[] = [answer.title];
  if (answer.summary) lines.push('', answer.summary);
  for (const section of answer.sections) {
    lines.push('', `--- ${section.title} ---`);
    if (section.body) lines.push(section.body);
    if (section.bullets?.length) {
      for (const bullet of section.bullets) lines.push(`- ${bullet}`);
    }
    if (section.steps?.length) {
      section.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
    }
    if (section.note) lines.push(`Nota: ${section.note}`);
    if (section.links?.length) {
      for (const link of section.links) {
        const text = link.to.startsWith('http')
          ? link.to
          : `${window.location.origin}${canonicalAppPath(link.to)}`;
        lines.push(`Enlace: ${link.label} → ${text}`);
      }
    }
  }
  if (answer.sources.length > 0) {
    lines.push('', 'Fuentes:');
    for (const source of answer.sources) {
      lines.push(
        `- ${source.label}${source.note ? ` (${source.note})` : ''}${
          source.url ? ` → ${source.url}` : ''
        }`,
      );
    }
  }
  if (answer.disclaimer) lines.push('', answer.disclaimer);
  return lines.join('\n');
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Continúa con el fallback.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

function AssistantLinkItem({
  link,
  onNavigate,
}: {
  link: AssistantLink;
  onNavigate: () => void;
}) {
  return (
    <Link
      to={canonicalAppPath(link.to)}
      className="sst-assistant-link"
      onClick={onNavigate}
    >
      <span className="sst-assistant-link__arrow" aria-hidden="true">
        →
      </span>
      <span className="sst-assistant-link__copy">
        <strong>{link.label}</strong>
        {link.description && <small>{link.description}</small>}
      </span>
    </Link>
  );
}

function AnswerSection({
  section,
  onNavigate,
}: {
  section: AssistantSection;
  onNavigate: () => void;
}) {
  const tone = section.tone && section.tone !== 'neutral' ? section.tone : null;
  return (
    <section
      className={`sst-assistant-section${
        tone ? ` sst-assistant-section--${tone}` : ''
      }`}
    >
      <h4>{section.title}</h4>
      {section.body && <p className="sst-assistant-section__body">{section.body}</p>}
      {section.bullets && section.bullets.length > 0 && (
        <ul className="sst-assistant-list">
          {section.bullets.map((bullet, index) => (
            <li key={`${section.key}-bullet-${index}`}>{bullet}</li>
          ))}
        </ul>
      )}
      {section.steps && section.steps.length > 0 && (
        <ol className="sst-assistant-steps">
          {section.steps.map((step, index) => (
            <li key={`${section.key}-step-${index}`}>{step}</li>
          ))}
        </ol>
      )}
      {section.note && <p className="sst-assistant-section__note">{section.note}</p>}
      {section.links && section.links.length > 0 && (
        <div className="sst-assistant-links">
          {section.links.map((link, index) => (
            <AssistantLinkItem
              key={`${section.key}-${link.to}-${index}`}
              link={link}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function AnswerCard({
  message,
  copied,
  onCopy,
  onNavigate,
}: {
  message: AssistantBotMessage;
  copied: boolean;
  onCopy: (answer: AssistantAnswer) => void;
  onNavigate: () => void;
}) {
  const { answer } = message;
  return (
    <article
      className={`sst-assistant-answer sst-assistant-answer--${answer.kind}`}
      aria-label={`Respuesta del asistente: ${answer.title}`}
    >
      <div className="sst-assistant-answer__meta">
        <span className="sst-assistant-answer__eyebrow">{answer.eyebrow}</span>
        <span
          className={`sst-assistant-confidence sst-assistant-confidence--${answer.confidence}`}
        >
          {confidenceLabel(answer.confidence)}
        </span>
      </div>
      <h3>{answer.title}</h3>
      {answer.summary && <p className="sst-assistant-answer__summary">{answer.summary}</p>}
      <div className="sst-assistant-answer__sections">
        {answer.sections.map((section) => (
          <AnswerSection
            key={section.key}
            section={section}
            onNavigate={onNavigate}
          />
        ))}
      </div>
      {answer.sources.length > 0 && (
        <div className="sst-assistant-sources">
          <h4>Fuentes</h4>
          <ul>
            {answer.sources.map((source, index) => (
              <li key={`${source.label}-${index}`}>
                {source.url ? (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {source.label} <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <span>{source.label}</span>
                )}
                {source.note && <small>{source.note}</small>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {answer.disclaimer && (
        <p className="sst-assistant-disclaimer">{answer.disclaimer}</p>
      )}
      <div className="sst-assistant-answer__footer">
        <button
          type="button"
          className="sst-assistant-copy"
          onClick={() => onCopy(answer)}
        >
          {copied ? 'Respuesta copiada' : 'Copiar respuesta'}
        </button>
      </div>
    </article>
  );
}

export function SstAssistantPanel({
  pathname,
  search,
  onClose,
}: SstAssistantPanelProps) {
  const context = useAppSelector((state) => state.auth.context);
  const tenantId = context?.tenant_id ?? 'tenant';
  const userId = context?.user_id ?? 'user';
  const key = useMemo(() => storageKey(tenantId, userId), [tenantId, userId]);
  const year = useMemo(() => parseYear(search), [search]);
  const hasSstRead = context?.permissions.includes('sst.read') ?? false;

  const companyContext = useSstAssistantContext({ year, hasSstRead });
  const companyContextRef = useRef(companyContext);
  const pathnameRef = useRef(pathname);
  const searchRef = useRef(search);
  useEffect(() => {
    companyContextRef.current = companyContext;
  }, [companyContext]);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);
  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  const [messages, setMessages] = useState<AssistantMessage[]>(() => {
    const restored = loadMessages(key);
    return restored ?? [welcomeMessage(pathname, search)];
  });
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    saveMessages(key, messages);
  }, [key, messages]);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      if (copiedTimerRef.current != null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 40);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !panelRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousActive?.isConnected) previousActive.focus();
    };
  }, [onClose]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const frame = window.requestAnimationFrame(() => {
      scroll.scrollTop = scroll.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, thinking]);

  useEffect(() => {
    const area = textareaRef.current;
    if (!area) return;
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight, 132)}px`;
  }, [input]);

  const activeModule = useMemo(() => findModuleForPath(pathname), [pathname]);
  const standardMatch = pathname.match(
    /\/app\/sst\/cumplimiento\/estandares\/([1-7]\.\d\.\d{1,2})/,
  );
  const locationLabel = standardMatch
    ? `Estándar ${standardMatch[1]}`
    : activeModule?.title ?? null;

  const lastAssistant = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]!;
      if (message.role === 'assistant') return message;
    }
    return null;
  }, [messages]);

  const contextualPrompts = useMemo(
    () => suggestedQuestionsForContext(pathname, companyContext),
    [companyContext, pathname],
  );

  const prompts = useMemo(() => {
    if (!lastAssistant) return contextualPrompts.slice(0, 4);
    if (messages.length <= 1) {
      return uniqueStrings([
        ...contextualPrompts,
        ...lastAssistant.answer.suggestions,
      ]).slice(0, 4);
    }
    return lastAssistant.answer.suggestions.slice(0, 4);
  }, [contextualPrompts, lastAssistant, messages.length]);

  function sendQuestion(raw: string) {
    const question = raw.trim();
    if (!question || thinking) return;
    const now = nowIso();
    const userMessage: AssistantUserMessage = {
      id: answerId('user'),
      role: 'user',
      text: question.slice(0, MAX_QUESTION_LENGTH),
      at: now,
    };
    setMessages((current) => [...current, userMessage]);
    setInput('');
    setThinking(true);
    setCopiedId(null);
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      try {
        const answer = answerQuestion(question, {
          pathname: pathnameRef.current,
          search: searchRef.current,
          context: companyContextRef.current,
        });
        const assistantMessage: AssistantBotMessage = {
          id: answerId('assistant'),
          role: 'assistant',
          answer,
          at: nowIso(),
        };
        setMessages((current) => [...current, assistantMessage]);
      } catch (error) {
        console.error('No se pudo responder con el asistente SST', error);
        setMessages((current) => [
          ...current,
          {
            id: answerId('assistant'),
            role: 'assistant',
            at: nowIso(),
            answer: {
              id: answerId('error'),
              kind: 'fallback',
              eyebrow: 'Asistente SST · base local',
              title: 'No pude procesar la consulta',
              summary:
                'Ocurrió un error al buscar en la base de conocimiento local. Intenta reformular la pregunta o vuelve a intentarlo.',
              sections: [
                {
                  key: 'reintento',
                  title: 'Qué puedes hacer',
                  bullets: [
                    'Reformula la pregunta con menos palabras o indicando el estándar o la norma.',
                    'Prueba con «¿Qué puedes hacer?» para ver los temas disponibles.',
                  ],
                },
              ],
              sources: [],
              suggestions: ['¿Qué puedes hacer?', '¿Cómo vamos en el SG-SST?'],
              confidence: 'baja',
            },
          },
        ]);
      } finally {
        setThinking(false);
        timerRef.current = null;
      }
    }, 140);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendQuestion(input);
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendQuestion(input);
    }
  }

  function handleNavigate() {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 860px)').matches
    ) {
      onClose();
    }
  }

  function startNewConversation() {
    if (thinking) return;
    setMessages([welcomeMessage(pathnameRef.current, searchRef.current)]);
    setInput('');
    setCopiedId(null);
  }

  async function handleCopy(answer: AssistantAnswer) {
    const ok = await copyToClipboard(answerToText(answer));
    if (!ok) return;
    setCopiedId(answer.id);
    if (copiedTimerRef.current != null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="sst-assistant-layer">
      <div
        className="sst-assistant-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        id="sst-assistant-panel"
        className="sst-assistant-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sst-assistant-title"
      >
        <header className="sst-assistant-header">
          <div className="sst-assistant-brand">
            <span className="sst-assistant-mark" aria-hidden="true">
              IA
            </span>
            <div>
              <span className="sst-assistant-eyebrow">Asistente interno</span>
              <h2 id="sst-assistant-title">Asistente SST</h2>
            </div>
          </div>
          <div className="sst-assistant-header-actions">
            <button
              type="button"
              className="sst-assistant-header-button"
              onClick={startNewConversation}
              disabled={thinking || messages.length <= 1}
              title="Iniciar una conversación nueva"
            >
              Nueva
            </button>
            <button
              type="button"
              className="sst-assistant-close"
              onClick={onClose}
              aria-label="Cerrar Asistente SST"
              title="Cerrar (Esc)"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        </header>

        <div className="sst-assistant-contextbar">
          <span className="sst-assistant-pill">Local · sin API externa</span>
          <span className="sst-assistant-pill">
            {!companyContext.enabled
              ? 'Solo consulta'
              : companyContext.isLoading
                ? 'Leyendo tu empresa…'
                : 'Datos agregados'}
          </span>
          {locationLabel && (
            <span className="sst-assistant-contextbar__location">
              Estás en: <strong>{locationLabel}</strong>
            </span>
          )}
        </div>

        <div
          className="sst-assistant-scroll"
          ref={scrollRef}
          tabIndex={0}
          aria-label="Conversación con el Asistente SST"
        >
          {messages.map((message) =>
            message.role === 'user' ? (
              <div
                key={message.id}
                className="sst-assistant-user"
                aria-label="Tu pregunta"
              >
                <p>{message.text}</p>
              </div>
            ) : (
              <AnswerCard
                key={message.id}
                message={message}
                copied={copiedId === message.answer.id}
                onCopy={(answer) => void handleCopy(answer)}
                onNavigate={handleNavigate}
              />
            ),
          )}
          {thinking && (
            <div className="sst-assistant-thinking" role="status" aria-live="polite">
              <span className="sst-assistant-thinking__dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Buscando en normativa, en la app y en tus datos agregados…
            </div>
          )}
        </div>

        <div className="sst-assistant-composer">
          {!thinking && prompts.length > 0 && (
            <div
              className="sst-assistant-suggestions"
              aria-label="Preguntas sugeridas"
            >
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="sst-assistant-chip"
                  onClick={() => sendQuestion(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
          <form className="sst-assistant-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="sst-assistant-input">
              Pregunta al Asistente SST
            </label>
            <textarea
              id="sst-assistant-input"
              ref={textareaRef}
              className="sst-assistant-input"
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Pregunta por una norma, un módulo o tu empresa…"
              maxLength={MAX_QUESTION_LENGTH}
              disabled={thinking}
            />
            <button
              type="submit"
              className="sst-assistant-send"
              disabled={!input.trim() || thinking}
            >
              {thinking ? '…' : 'Enviar'}
            </button>
          </form>
          <p className="sst-assistant-footnote">
            Respuestas locales con citas. No reemplaza al médico laboral, al
            abogado laboralista ni al asesor SST con licencia.
          </p>
        </div>
      </aside>
    </div>
  );
}
