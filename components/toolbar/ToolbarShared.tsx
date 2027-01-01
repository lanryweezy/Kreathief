import React from 'react';
import { Icons } from '../../constants';
import { log } from '../../utils/log';

// Lightweight recursive-descent arithmetic parser (+, -, *, /, unary +/-, parentheses)
// Replaces mathjs (~665 kB) for toolbar numeric expression inputs.
const parseArithmeticExpression = (input: string): number => {
  let pos = 0;
  const len = input.length;

  const skipSpaces = () => {
    while (pos < len && input[pos] === ' ') {
      pos++;
    }
  };

  const parseExpression = (): number => {
    let left = parseTerm();
    while (pos < len) {
      skipSpaces();
      if (pos < len && (input[pos] === '+' || input[pos] === '-')) {
        const op = input[pos++];
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (pos < len) {
      skipSpaces();
      if (pos < len && (input[pos] === '*' || input[pos] === '/')) {
        const op = input[pos++];
        const right = parseFactor();
        left = op === '*' ? left * right : left / right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    skipSpaces();
    if (pos < len && (input[pos] === '+' || input[pos] === '-')) {
      const op = input[pos++];
      const val = parseFactor();
      return op === '-' ? -val : val;
    }
    if (pos < len && input[pos] === '(') {
      pos++;
      const val = parseExpression();
      skipSpaces();
      if (pos >= len || input[pos] !== ')') {
        throw new Error('Unclosed parenthesis');
      }
      pos++;
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (pos < len && ((input[pos] >= '0' && input[pos] <= '9') || (input[pos] === '.' && !hasDot))) {
      if (input[pos] === '.') {
        hasDot = true;
      }
      pos++;
    }
    if (start === pos) {
      throw new Error('Unexpected token');
    }
    return parseFloat(input.slice(start, pos));
  };

  const result = parseExpression();
  skipSpaces();
  if (pos !== len || !Number.isFinite(result)) {
    return NaN;
  }
  return result;
};

export const safeEvaluate = (expr: string): number => {
  const sanitized = expr.replace(/[^-()\d/*+.]/g, '');
  if (!sanitized || !/^[\d\s+\-*/.()]+$/.test(sanitized)) {
    return NaN;
  }
  try {
    const result = parseArithmeticExpression(sanitized);
    return typeof result === 'number' && Number.isFinite(result) ? result : NaN;
  } catch (error) {
    log.error('[ToolbarShared] safeEvaluate failed', error, { expr, sanitized });
    return NaN;
  }
};

export const Divider = React.memo(() => <div className="h-5 w-px bg-white/10 mx-0.5 shrink-0 hidden sm:block"></div>);

/**
 * Shared hook to handle math evaluation and nudging logic for input fields
 */
function useMathInputHandlers({
  value,
  onChange,
  step = 1,
  min,
  max,
}: {
  value: any;
  onChange: any;
  step?: number;
  min?: number;
  max?: number;
}) {
  const notify = React.useCallback(
    (val: number) => {
      let sanitized = isNaN(val) ? 16 : val;
      if (typeof min === 'number') {
        sanitized = Math.max(min, sanitized);
      }
      if (typeof max === 'number') {
        sanitized = Math.min(max, sanitized);
      }
      if (typeof onChange === 'function') {
        onChange({ target: { value: sanitized } } as any);
      }
    },
    [onChange, min, max]
  );

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        try {
          const result = safeEvaluate(e.currentTarget.value);
          if (!isNaN(result)) {
            notify(result);
          }
        } catch (error) {
          log.error('[ToolbarShared] Enter key evaluation failed', error, { value: e.currentTarget.value });
        }
        e.currentTarget.blur();
      }
      // Shift+Arrow power nudging
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const delta = e.shiftKey ? 10 : 1;
        const direction = e.key === 'ArrowUp' ? 1 : -1;
        const cur = typeof value === 'number' && !isNaN(value) ? value : parseFloat(String(value)) || 0;
        notify(cur + delta * direction * step);
        e.preventDefault();
      }
    },
    [value, notify, step]
  );

  const handleBlur = React.useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      try {
        const result = safeEvaluate(e.target.value);
        if (!isNaN(result)) {
          notify(result);
        }
      } catch (error) {
        log.error('[ToolbarShared] Blur evaluation failed', error, { value: e.target.value });
        const cur = typeof value === 'number' && !isNaN(value) ? value : 16;
        e.target.value = String(Math.round(cur));
      }
    },
    [value, notify]
  );

  return { onKeyDown: handleKeyDown, onBlur: handleBlur };
}

export const IconButton = React.memo(
  React.forwardRef(
    (
      {
        onClick,
        onContextMenu,
        active,
        title,
        children,
        disabled,
        loading,
        shortcut,
        className = '',
        'aria-label': ariaLabel,
        'data-testid': dataTestId,
        ...rest
      }: any,
      ref: React.ForwardedRef<HTMLButtonElement>
    ) => {
      const resolvedTitle = shortcut && title && !String(title).includes(shortcut) ? `${title} (${shortcut})` : title;
      return (
        <button
          {...rest}
          ref={ref}
          type="button"
          onClick={onClick}
          onContextMenu={onContextMenu}
          disabled={disabled || loading}
          title={resolvedTitle}
          data-testid={
            dataTestId ||
            (ariaLabel
              ? `icon-button-${ariaLabel.toLowerCase().replace(/\s+/g, '-')}`
              : title
                ? `icon-button-${title.toLowerCase().replace(/\s+/g, '-')}`
                : undefined)
          }
          aria-label={ariaLabel || title}
          aria-pressed={active}
          aria-busy={loading}
          className={`min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 p-1.5 md:p-0 rounded-lg transition-all flex items-center justify-center relative group/btn focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 ${
            active ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-sm' : 'text-zinc-400 hover:bg-white/10 hover:text-white'
          } ${disabled || loading ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer active:scale-[0.96]'} ${className}`}
        >
          {loading ? <Icons.RotateCw className="w-3.5 h-3.5 animate-spin text-zinc-200" /> : children}
        </button>
      );
    }
  )
);

function formatNumericDisplay(val: number, step: number): string {
  if (!Number.isFinite(val)) {
    return '0';
  }
  if (step < 1) {
    return String(Number(val.toFixed(2)));
  }
  return String(Math.round(val));
}

export const NumberInput = React.memo(({ value, onChange, title, icon: Icon, unit = '', onFocus, step = 1 }: any) => {
  const [isScrubbing, setIsScrubbing] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(false);
  const [draft, setDraft] = React.useState(() => formatNumericDisplay(Number(value), step));
  const scrubRef = React.useRef<{ startX: number; startVal: number } | null>(null);
  const iconRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isFocused) {
      setDraft(formatNumericDisplay(Number(value), step));
    }
  }, [value, step, isFocused]);

  const handleMouseDown = React.useCallback(
    (e: React.MouseEvent) => {
      setIsScrubbing(true);
      scrubRef.current = { startX: e.clientX, startVal: value };
      document.body.style.cursor = 'ew-resize';

      const handleMouseMove = (me: MouseEvent) => {
        if (!scrubRef.current) {
          return;
        }
        const dx = me.clientX - scrubRef.current.startX;
        const newVal = scrubRef.current.startVal + dx * step;
        setDraft(formatNumericDisplay(newVal, step));
        onChange({ target: { value: newVal } } as any);
      };

      const handleMouseUp = () => {
        setIsScrubbing(false);
        scrubRef.current = null;
        document.body.style.cursor = 'default';
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [value, onChange, step]
  );

  const { onKeyDown, onBlur } = useMathInputHandlers({ value, onChange, step });

  return (
    <div
      className={`flex items-center gap-1.5 px-2 py-1 bg-black/20 border border-white/10 rounded-lg hover:border-white/30 hover:bg-black/30 transition-all focus-within:border-white/50 focus-within:ring-1 focus-within:ring-white/30 group/input relative ${isScrubbing ? 'ring-1 ring-white/40 bg-black/40' : ''}`}
      title={title}
    >
      {isScrubbing && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-gray-900 text-white text-[10px] font-mono rounded-md border border-gray-700 shadow-lg z-50 whitespace-nowrap pointer-events-none">
          {formatNumericDisplay(Number(value), step)}
        </div>
      )}
      {Icon && (
        <div
          ref={iconRef}
          onMouseDown={handleMouseDown}
          className="cursor-ew-resize flex items-center justify-center p-0.5 rounded hover:bg-white/10"
        >
          <Icon
            className="w-3 h-3 text-gray-500 group-hover/input:text-gray-300 transition-colors"
            aria-hidden="true"
          />
        </div>
      )}
      <input
        type="text"
        inputMode="decimal"
        aria-label={title}
        className="w-12 bg-transparent text-xs text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none font-mono"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => {
          setIsFocused(true);
          e.currentTarget.select();
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          onBlur(e);
        }}
        onKeyDown={(e) => {
          onKeyDown(e);
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? step * 10 : step);
            const cur = parseFloat(draft);
            if (!isNaN(cur)) {
              setDraft(formatNumericDisplay(cur + delta, step));
            }
          }
        }}
      />
      {unit && (
        <span className="text-[10px] text-zinc-500 uppercase font-semibold" aria-hidden="true">
          {unit}
        </span>
      )}
    </div>
  );
});

export const CompactInput = React.memo(
  ({ value, onChange, min, max, label, title, width = 'w-12', step = 1, onFocus }: any) => {
    const id = React.useMemo(() => `compact-input-${crypto.randomUUID().substring(0, 9)}`, []);
    const [isFocused, setIsFocused] = React.useState(false);
    const [draft, setDraft] = React.useState(() => formatNumericDisplay(Number(value), step));

    React.useEffect(() => {
      if (!isFocused) {
        setDraft(formatNumericDisplay(Number(value), step));
      }
    }, [value, step, isFocused]);

    const { onKeyDown, onBlur } = useMathInputHandlers({ value, onChange, step, min, max });

    return (
      <div
        title={title}
        className="flex items-center gap-1.5 bg-black/20 border border-white/10 rounded-lg px-2 py-1 hover:border-white/30 hover:bg-black/30 focus-within:border-white/50 focus-within:ring-1 focus-within:ring-white/30 focus-within:bg-black/40 transition-all group"
      >
        {label && (
          <label
            htmlFor={id}
            className="text-[10px] font-semibold text-zinc-400 group-focus-within:text-white select-none cursor-pointer"
          >
            {label}
          </label>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          data-testid={`compact-input-${label ? label.toLowerCase() : 'field'}`}
          aria-label={title || label}
          className={`bg-transparent text-[11px] text-white outline-none font-mono text-center no-spinner ${width}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => {
            setIsFocused(true);
            e.currentTarget.select();
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur(e);
          }}
          onKeyDown={(e) => {
            onKeyDown(e);
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? step * 10 : step);
              const cur = parseFloat(draft);
              if (!isNaN(cur)) {
                const next = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, cur + delta));
                setDraft(formatNumericDisplay(next, step));
              }
            }
          }}
        />
      </div>
    );
  }
);

Divider.displayName = 'Divider';
IconButton.displayName = 'IconButton';
NumberInput.displayName = 'NumberInput';
CompactInput.displayName = 'CompactInput';
