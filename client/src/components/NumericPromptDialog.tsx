import { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface NumericPromptDialogProps {
  open: boolean;
  title: string;
  defaultValue?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

export function NumericPromptDialog({ open, title, defaultValue = "", onConfirm, onCancel }: NumericPromptDialogProps) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setValue(defaultValue);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [open, defaultValue]);

  const handleSubmit = useCallback(() => {
    onConfirm(value);
  }, [value, onConfirm]);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-[340px] rounded-2xl p-5 gap-4" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="pb-0">
          <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
        </DialogHeader>
        <Input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
          className="text-lg h-11 rounded-xl"
          data-testid="input-numeric-prompt"
        />
        <DialogFooter className="flex-row justify-end gap-2 pt-0">
          <Button variant="ghost" onClick={onCancel} className="text-sm" data-testid="button-numeric-prompt-cancel">
            Cancel
          </Button>
          <Button onClick={handleSubmit} className="text-sm font-bold" data-testid="button-numeric-prompt-ok">
            OK
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PromptState {
  open: boolean;
  title: string;
  defaultValue: string;
  resolve: ((value: string | null) => void) | null;
}

export function useNumericPrompt() {
  const [state, setState] = useState<PromptState>({ open: false, title: "", defaultValue: "", resolve: null });

  const prompt = useCallback((title: string, defaultValue: string = ""): Promise<string | null> => {
    return new Promise((resolve) => {
      setState({ open: true, title, defaultValue, resolve });
    });
  }, []);

  const dialog = (
    <NumericPromptDialog
      open={state.open}
      title={state.title}
      defaultValue={state.defaultValue}
      onConfirm={(value) => {
        state.resolve?.(value);
        setState((s) => ({ ...s, open: false, resolve: null }));
      }}
      onCancel={() => {
        state.resolve?.(null);
        setState((s) => ({ ...s, open: false, resolve: null }));
      }}
    />
  );

  return { prompt, dialog };
}
