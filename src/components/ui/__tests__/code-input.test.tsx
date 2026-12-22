import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { CodeInput } from "../CodeInput";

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
});
