import { fireEvent, render, screen } from "@testing-library/react-native";

import { Switch } from "../Switch";

const turned = jest.fn();
beforeEach(() => turned.mockClear());

// On Android the switch itself is smaller than a thumb, and people expect the words to turn it too.
it.each([false, true])("turns when its words are pressed, from %s", async (value) => {
  await render(<Switch label="Customers can see you" note="They can call you" value={value} onValueChange={turned} />);
  fireEvent.press(screen.getByText("Customers can see you"));
  expect(turned).toHaveBeenLastCalledWith(!value);
  fireEvent.press(screen.getByText("They can call you"));
  expect(turned).toHaveBeenCalledTimes(2);
});

it("doesn't turn while it can't be moved", async () => {
  await render(<Switch label="Customers can see you" value={false} onValueChange={turned} disabled />);
  fireEvent.press(screen.getByText("Customers can see you"));
  expect(turned).not.toHaveBeenCalled();
});

it("is one thing to press for a screen reader and a keyboard: the switch", async () => {
  await render(<Switch label="Customers can see you" value onValueChange={turned} />);
  expect(screen.getAllByRole("switch")).toHaveLength(1);
  expect(screen.queryByRole("button")).toBeNull();
  let at = screen.getByText("Customers can see you").parent;
  while (at) {
    expect(at.props.focusable).not.toBe(true);
    at = at.parent;
  }
});
