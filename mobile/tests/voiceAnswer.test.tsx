import { voiceAnswer } from "../src/voiceAnswer";
test.each([
  ["My name is Sai.", "Sai"],
  ["My name was Chinni", "Chinni"],
  ["Hello Nemo, my name was Chinni.", "Chinni"],
  ["My name was", ""],
  ["My nickname is Chinni. I am a student.", "Chinni"],
  ["I go by Chinni", "Chinni"],
  ["S A I", "Sai"],
  ["Hey Nemo, my name is Sai and I am a student.", "Sai"],
  ["I'm Saeed", "Saeed"],
  ["Call me Priya Sharma.", "Priya Sharma"],
  ["I am Sai from Hyderabad", "Sai"],
  ["My name is", ""],
])("name from %s", (text, name) =>
  expect(voiceAnswer("name", text) ?? "").toBe(name),
);
test("sentence answers keep only the requested value", () => {
  expect(voiceAnswer("occupation", "I work as a software engineer.")).toBe(
    "software engineer",
  );
  expect(
    voiceAnswer("employment", "I'm self-employed.", [
      "Employed",
      "Self-employed",
    ]),
  ).toBe("Self-employed");
  expect(voiceAnswer("age", "I am 22 years old")).toBe("22");
  expect(
    voiceAnswer("frequency", "I get paid every two weeks", [
      "Weekly",
      "Monthly",
    ]),
  ).toBe("Fortnightly");
  expect(voiceAnswer("pay", "I earn fifty thousand rupees", [], true)).toBe(
    "50000",
  );
});
