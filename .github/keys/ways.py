# For an emulator build alone: the last digit of the number typed picks how the code page asks for its keyboard.
p = "app/(auth)/phone.tsx"
s = open(p, encoding="utf8").read()
old = "        router.push({ pathname: \"/code\""
assert s.count(old) == 1
s = s.replace(old, "        (globalThis as { __way?: string }).__way = digits.slice(-1);\n        if (digits.endsWith(\"4\")) Keyboard.dismiss();\n" + old)
open(p, "w", encoding="utf8").write(s)

p = "src/components/ui/CodeInput.tsx"
s = open(p, encoding="utf8").read()
s = s.replace('import { Animated, Pressable,', 'import { Animated, Keyboard, Pressable,')
start = s.index("  useEffect(() => {\n    if (autoFocus && editable) {")
end = s.index("  }, [autoFocus, editable]);\n") + len("  }, [autoFocus, editable]);\n")
s = s[:start] + '''  const [way] = useState(() => (globalThis as { __way?: string }).__way ?? "0");
  useEffect(() => {
    if (!autoFocus || !editable) return;
    const log = (m: string) => console.warn(`way ${way}: ${m}; up ${Keyboard.isVisible()}, focused ${input.current?.isFocused()}`);
    const ids: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, f: () => void) => ids.push(setTimeout(f, ms));
    const ask = (m: string) => {
      input.current?.focus();
      log(m);
    };
    if (way === "0" || way === "3" || way === "4") at(250, () => ask("asked at 250"));
    if (way === "2") at(700, () => ask("asked at 700"));
    if (way === "5") at(1200, () => ask("asked at 1200"));
    if (way === "3")
      at(900, () => {
        log("looked at 900");
        if (Keyboard.isVisible()) return;
        input.current?.blur();
        ask("asked again");
      });
    at(3000, () => log("at 3000"));
    return () => ids.forEach(clearTimeout);
  }, [autoFocus, editable, way]);
''' + s[end:]
old = "          caretHidden\n"
assert s.count(old) == 1
s = s.replace(old, "          autoFocus={way === \"1\"}\n" + old)
open(p, "w", encoding="utf8").write(s)
