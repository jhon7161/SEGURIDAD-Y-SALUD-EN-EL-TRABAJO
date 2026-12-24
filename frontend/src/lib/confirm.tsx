import { useEffect, useState, type ReactNode } from 'react';
import { FullScreenView } from '../components/FullScreenView';

type ConfirmTone = 'default' | 'danger';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

export interface PromptOptions extends ConfirmOptions {
  inputLabel: string;
  inputPlaceholder?: string;
  defaultValue?: string;
}

type ConfirmRequest =
  | {
      id: number;
      kind: 'confirm';
      options: ConfirmOptions;
      resolve: (value: boolean) => void;
    }
  | {
      id: number;
      kind: 'prompt';
      options: PromptOptions;
      resolve: (value: string | null) => void;
    }
  | {
      id: number;
      kind: 'notify';
      options: ConfirmOptions;
      resolve: () => void;
    };

type Listener = (request: ConfirmRequest) => void;

let listener: Listener | null = null;
let nextId = 1;

function normalizeOptions(input: string | ConfirmOptions): ConfirmOptions {
  return typeof input === 'string' ? { message: input } : input;
}

function request(request: ConfirmRequest) {
  if (!listener) {
    // El proveedor se monta en la raíz de la app. Si por alguna razón no está
    // disponible, se evita abrir un diálogo nativo del navegador.
    if (request.kind === 'confirm') request.resolve(false);
    else if (request.kind === 'prompt') request.resolve(null);
    else request.resolve();
    return;
  }
  listener(request);
}

/**
 * Confirmación propia a pantalla completa. Reemplaza el confirm nativo.
 */
export function confirmAction(
  input: string | ConfirmOptions,
): Promise<boolean> {
  return new Promise((resolve) => {
    request({
      id: nextId++,
      kind: 'confirm',
      options: normalizeOptions(input),
      resolve,
    });
  });
}

/**
 * Solicitud de un dato con vista propia a pantalla completa. Reemplaza el
 * prompt nativo.
 */
export function promptAction(
  input: string | PromptOptions,
): Promise<string | null> {
  return new Promise((resolve) => {
    request({
      id: nextId++,
      kind: 'prompt',
      options:
        typeof input === 'string'
          ? { message: input, inputLabel: 'Valor' }
          : input,
      resolve,
    });
  });
}

/**
 * Aviso propio a pantalla completa. Reemplaza el alert nativo.
 */
export function notifyAction(
  input: string | ConfirmOptions,
): Promise<void> {
  return new Promise((resolve) => {
    request({
      id: nextId++,
      kind: 'notify',
      options: normalizeOptions(input),
      resolve,
    });
  });
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ConfirmRequest | null>(null);
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    listener = (next) => {
      setCurrent(next);
      setInputValue(
        next.kind === 'prompt' ? next.options.defaultValue ?? '' : '',
      );
    };
    return () => {
      listener = null;
    };
  }, []);

  function finish(value: boolean | string | null) {
    if (!current) return;
    if (current.kind === 'confirm') {
      current.resolve(Boolean(value));
    } else if (current.kind === 'prompt') {
      current.resolve(typeof value === 'string' ? value : null);
    } else {
      current.resolve();
    }
    setCurrent(null);
  }

  const options = current?.options;
  const isPrompt = current?.kind === 'prompt';
  const isNotify = current?.kind === 'notify';
  const tone = options?.tone;
  const title =
    options?.title ??
    (isNotify ? 'Aviso' : isPrompt ? 'Ingresar dato' : 'Confirmar acción');

  return (
    <>
      {children}
      <FullScreenView
        open={Boolean(current)}
        title={title}
        eyebrow={tone === 'danger' ? 'Acción delicada' : 'Confirmación'}
        onClose={() => finish(isNotify ? true : false)}
      >
        {options && (
          <div className="confirm-action">
            <p>{options.message}</p>
            {current?.kind === 'prompt' && (
              <label className="field">
                <span>{current.options.inputLabel}</span>
                <input
                  className="input"
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  placeholder={current.options.inputPlaceholder}
                  autoFocus
                />
              </label>
            )}
            <div className="row-actions">
              {!isNotify && (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => finish(false)}
                >
                  {options.cancelLabel ?? 'Cancelar'}
                </button>
              )}
              <button
                type="button"
                className={`button ${
                  tone === 'danger' ? 'button--danger' : 'button--primary'
                }`}
                onClick={() => finish(isPrompt ? inputValue : true)}
              >
                {options.confirmLabel ??
                  (isNotify ? 'Entendido' : 'Confirmar')}
              </button>
            </div>
          </div>
        )}
      </FullScreenView>
    </>
  );
}
