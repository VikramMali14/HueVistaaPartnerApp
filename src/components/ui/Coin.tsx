import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

/**
 * A HueVistaa point, drawn as a gold coin with the logo's H on it. Points aren't money, and the coin
 * says so: it is ours, not a rupee.
 */
export function Coin({ size = 40 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Circle cx={24} cy={26} r={21} fill="#c77700" />
        <Circle cx={24} cy={23} r={21} fill="#ffc23a" />
        <Circle cx={24} cy={23} r={16.4} fill="#ffd66b" stroke="#e89a0c" strokeWidth={1.8} />
        <Rect x={16.4} y={14.6} width={5} height={16.8} rx={1.1} fill="#a35c00" />
        <Rect x={26.6} y={14.6} width={5} height={16.8} rx={1.1} fill="#a35c00" />
        <Rect x={20.6} y={20.9} width={6.8} height={4.2} fill="#a35c00" />
        <Path d="M8.4 18.5A16.6 16.6 0 0 1 19 7.2" stroke="#fff3cf" strokeWidth={2.4} strokeLinecap="round" fill="none" />
      </Svg>
    </View>
  );
}
