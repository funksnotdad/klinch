// Types for libs/ink-full.js (inkjs 2.4.0, MIT) — only what the game uses (Talk.js, tests).
declare namespace inkjs {
    class Choice { text: string; index: number; }
    class StoryState { ToJson(): string; LoadJson(json: string): void; }
    class VariablesState { [name: string]: any; }
    class Story {
        canContinue: boolean;
        currentChoices: Choice[];
        currentTags: string[];
        state: StoryState;
        variablesState: VariablesState;
        Continue(): string;
        ContinueMaximally(): string;
        ChooseChoiceIndex(index: number): void;
        ChoosePathString(path: string, resetCallstack?: boolean, args?: any[]): void;
        ResetState(): void;
        BindExternalFunction(name: string, fn: (...args: any[]) => any, lookaheadSafe?: boolean): void;
    }
    class Compiler {
        constructor(source: string, options?: any);
        Compile(): Story;
        errors: string[];
        warnings: string[];
    }
}
