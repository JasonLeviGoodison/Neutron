import { computeDeltaFromMarkdown } from "../src/lib/streamInsert";

const wrap = (code: string, lang: string = "") => `\n\n\`\`\`${lang}\n${code}`;
const wrapClose = (code: string, lang: string = "") => `${wrap(code, lang)}\n\`\`\``;

describe("computeDeltaFromMarkdown", () => {
  test("no code block -> no delta", () => {
    const state = "";
    const res = computeDeltaFromMarkdown(state, "Hello world");
    expect(res.delta).toBe("");
    expect(res.hasBlock).toBe(false);
  });

  test("partial block grows -> returns only new chars", () => {
    let state = "";
    let res = computeDeltaFromMarkdown(state, wrap("ABC"));
    expect(res.delta).toBe("ABC");
    state = res.delta;

    res = computeDeltaFromMarkdown(state, wrap("ABCD"));
    expect(res.delta).toBe("D");
    state = res.delta;

    res = computeDeltaFromMarkdown(state, wrap("ABCDE"));
    expect(res.delta).toBe("E");
  });

  test("block completes -> still only delta until end", () => {
    let state = "";
    let res = computeDeltaFromMarkdown(state, wrap("hello"));
    expect(res.delta).toBe("hello");
    state = res.delta;

    res = computeDeltaFromMarkdown(state, wrapClose("hello"));
    expect(res.delta).toBe("");
    expect(res.isComplete).toBe(true);
  });

  test("non-prefix change -> no delta (conservative mode)", () => {
    let state = "ABCDE";
    const res = computeDeltaFromMarkdown(state, wrap("XY"));
    expect(res.delta).toBe("");
    // state remains unchanged on non-prefix change
    expect(res.delta).toBe("ABCDE");
  });

  test("real-world: greeting text inside code block streams correctly (prefix growth)", () => {
    let state = "";
    let md = wrap("Hey Riz,\n\nP");
    let res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe("Hey Riz,\n\nP");
    state = res.delta;

    md = wrap("Hey Riz,\n\nPe");
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe("e");
    state = res.delta;

    md = wrap(
      "Hey Riz,\n\nPerfect, got the invite! Looking forward to the 7th.\n\nThanks for sending it over.\n\nCheers,\nJason\n"
    );
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta.length).toBeGreaterThan(0);
  });

  test("real-world: meeting confirmation streams correctly without language specified", () => {
    let state = "";
    let md = "\n\n```\nHello there! I hope this message finds you well.\n";
    let res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe("Hello there! I hope this message finds you well.\n");
    state = res.delta;

    md =
      "\n\n```\nHello there! I hope this message finds you well.\n\nIt was a pleasure coordinating";
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe("\nIt was a pleasure coordinating");
    state = res.delta;

    md =
      "\n\n```\nHello there! I hope this message finds you well.\n\nIt was a pleasure coordinating our schedules, and I appreciate your flexibility in finding a suitable time for our meeting with Ashish. I look forward to our video call on Tuesday, October 7th at 11:30 AM PDT.\n\nThank you again for your assistance.\n\nBest regards,\nJason\n```";
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe(
      " our schedules, and I appreciate your flexibility in finding a suitable time for our meeting with Ashish. I look forward to our video call on Tuesday, October 7th at 11:30 AM PDT.\n\nThank you again for your assistance.\n\nBest regards,\nJason\n"
    );
    expect(res.isComplete).toBe(true);
  });

  test("real-world: calendar confirmation email streams correctly", () => {
    let state = "";

    // Initial streaming: "Hey Riz,\n\nThanks"
    let md = wrapClose("Hey Riz,\n\nThanks");
    let res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe("Hey Riz,\n\nThanks");
    expect(res.isComplete).toBe(true);
    state = res.delta;

    // Full complete message arrives (non-prefix change from previous state)
    md = wrapClose(
      "Hey Riz,\n\nThanks for the heads up! I've got it on my calendar now. Looking forward to catching up with you and Ashish.\n\nSee you on the 7th!\n\nJason"
    );
    res = computeDeltaFromMarkdown(state, md);
    // Since this is a non-prefix change (the content was rewritten), no delta should be emitted
    expect(res.delta).toBe("");
    expect(res.delta).toBe("Hey Riz,\n\nThanks"); // State unchanged
    expect(res.hasBlock).toBe(true);
    expect(res.isComplete).toBe(true);
  });

  test("real-world: calendar confirmation email streams correctly with prefix growth", () => {
    let state = "";

    // Stream builds up progressively with prefix growth
    let md = wrap("Hey Riz,\n\nThanks");
    let res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe("Hey Riz,\n\nThanks");
    state = res.delta;

    md = wrap("Hey Riz,\n\nThanks for the heads up!");
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe(" for the heads up!");
    state = res.delta;

    md = wrap("Hey Riz,\n\nThanks for the heads up! I've got it on my calendar now.");
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe(" I've got it on my calendar now.");
    state = res.delta;

    md = wrapClose(
      "Hey Riz,\n\nThanks for the heads up! I've got it on my calendar now. Looking forward to catching up with you and Ashish.\n\nSee you on the 7th!\n\nJason"
    );
    res = computeDeltaFromMarkdown(state, md);
    expect(res.delta).toBe(
      " Looking forward to catching up with you and Ashish.\n\nSee you on the 7th!\n\nJason"
    );
    expect(res.isComplete).toBe(true);
  });
});
