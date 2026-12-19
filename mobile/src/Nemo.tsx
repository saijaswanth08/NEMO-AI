import { useState } from "react";
import { Pressable } from "react-native";
import Svg, {
  Path,
  Circle,
  Ellipse,
  Defs,
  RadialGradient,
  Stop,
} from "react-native-svg";

export function NemoFace({
  size,
  happy = false,
}: {
  size: number;
  happy?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
      <Defs>
        <RadialGradient id="mintFace" cx="44%" cy="39%" rx="58%" ry="65%">
          <Stop offset="0" stopColor="#e5fff4" />
          <Stop offset=".65" stopColor="#8cf7d4" />
          <Stop offset="1" stopColor="#10b89d" />
        </RadialGradient>
      </Defs>
      <Path
        d="M3 37C3 19 15 4 32 4S61 19 61 37Q61 59 32 59T3 37"
        fill="url(#mintFace)"
      />
      <Path
        d="M14 20Q17 15 23 13"
        fill="none"
        stroke="#edfff7"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {[20, 44].map((x) => (
        <Ellipse
          key={x}
          cx={x === 20 ? 15 : 49}
          cy="39"
          rx="5"
          ry="3"
          fill="#ffb6a7"
        />
      ))}
      {[20, 44].map((x) =>
        happy ? (
          <Path
            key={x}
            d={"M" + (x - 4) + " 33q4 -7 8 0"}
            fill="none"
            stroke="#16292c"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ) : (
          <Circle key={x} cx={x} cy="32" r="4.6" fill="#172528" />
        ),
      )}
      {!happy &&
        [19, 43].map((x) => (
          <Circle key={x} cx={x} cy="30" r="1.6" fill="white" />
        ))}
      <Path
        d="M28 38Q32 44 36 38"
        fill="none"
        stroke="#172528"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}
export function Nemo({
  size = 72,
  saving = false,
}: {
  size?: number;
  saving?: boolean;
}) {
  const [smile, toggle] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Change Nemo expression"
      onPress={() => toggle(!smile)}
    >
      <NemoFace size={size} happy={saving !== smile} />
    </Pressable>
  );
}
