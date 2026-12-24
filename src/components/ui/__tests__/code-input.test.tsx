import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createRef } from "react";
import { Keyboard, StyleSheet, TextInput } from "react-native";

import { CodeInput, type CodeInputHandle } from "../CodeInput";

/**
 * The boxes for a texted code are drawn; the field is laid over them and doesn't show. Android offers
 * the code from the message, and a screen reader finds the field, only when it isn't fully
 * transparent (View.isVisibleToUser); an iPhone passes over anything under 0.01.
 */
describe("the boxes for a texted code", () => {
  const show = async (props: Partial<Parameters<typeof CodeInput>[0]> = {}) =>
    render(<CodeInput label="Code" value="12" onChange={() => {}} testID="code" {...props} />);

  it("lay over them a field that the phone and a screen reader can see", async () => {
    await show();
    const field = screen.getByLabelText("Code");
    expect(field.props.testID).toBe("code");
    const { opacity, color } = StyleSheet.flatten(field.props.style);
    expect(opacity).toBeGreaterThan(0.01);
    // And that nobody else does.
    expect(opacity).toBeLessThan(0.05);
    expect(color).toBe("transparent");
  });

  it("ask the phone for the code in the message", async () => {
    await show();
    expect(screen.getByTestId("code").props).toMatchObject({ autoComplete: "sms-otp", textContentType: "oneTimeCode" });
  });

  it("are one field to a screen reader, not six boxes", async () => {
    await show();
    expect(screen.queryByText("1")).toBeNull();
    expect(screen.getByText("1", { includeHiddenElements: true })).toBeTruthy();
  });

  it("take the code out of a whole message", async () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    await show({ value: "", onChange, onComplete });
    await fireEvent.changeText(screen.getByTestId("code"), "123 456 is your code");
    expect(onChange).toHaveBeenCalledWith("123456");
    expect(onComplete).toHaveBeenCalledWith("123456");
  });

  /** Asked for from outside, phones up to Android 8 put it away again as the page opens. */
  it("open their own keyboard as the page comes in", async () => {
    const page = await show();
    expect(screen.getByTestId("code").props.autoFocus).toBe(true);
    await page.rerender(<CodeInput label="Code" value="" onChange={() => {}} testID="code" autoFocus={false} />);
    expect(screen.getByTestId("code").props.autoFocus).toBe(false);
  });

  /** A field that is switched off loses its keyboard for good, on every Android. */
  it("take nothing while a code is checked, and stay switched on", async () => {
    const onChange = jest.fn();
    await show({ value: "123456", editable: false, onChange });
    const { editable, accessibilityState } = screen.getByTestId("code").props;
    expect(editable).not.toBe(false);
    expect(accessibilityState).toEqual({ busy: true });
    await fireEvent.changeText(screen.getByTestId("code"), "1234567");
    expect(onChange).not.toHaveBeenCalled();
  });

  describe("asked for the keyboard", () => {
    const { isFocused, focus, blur } = TextInput.prototype as unknown as Record<"isFocused" | "focus" | "blur", jest.Mock>;
    const isVisible = jest.spyOn(Keyboard, "isVisible");
    const ask = async (hasFocus: boolean, keyboardUp: boolean) => {
      const boxes = createRef<CodeInputHandle>();
      await render(<CodeInput ref={boxes} label="Code" value="" onChange={() => {}} autoFocus={false} />);
      isFocused.mockReturnValue(hasFocus);
      isVisible.mockReturnValue(keyboardUp);
      for (const said of [focus, blur]) said.mockClear();
      await act(async () => boxes.current?.focus());
      return [blur.mock.calls.length, focus.mock.calls.length];
    };
    afterAll(() => {
      isFocused.mockReset();
      isVisible.mockRestore();
    });

    it("leave it alone when it is up for them", async () => {
      await expect(ask(true, true)).resolves.toEqual([0, 0]);
    });

    it("give the focus up first, since one that has it already gets no keyboard", async () => {
      await expect(ask(true, false)).resolves.toEqual([1, 1]);
      await expect(ask(false, true)).resolves.toEqual([1, 1]);
    });
  });
});
