// LevelEditsData.js — the hand edits of the levels by tier (LevelEdits.js lays them over the generated
// levels). Written whole by the level editor (/_utils/levels/) — edit there, not here.

/** @type {Record<string, any>} */
const LEVEL_EDITS = {
    1: {
        mod: {
            "barrel_small@38,15:0.4,0.377:1": {"t":"barrel_small","i":38,"j":15,"dx":0.45,"dy":0.377,"r":1,"v":0.929},
            "crate_broken@38,15:0.4,0.064:1": {"t":"crate_broken","i":38,"j":15,"dx":0.438,"dy":0.064,"r":1,"h":600,"n":1,"v":0.376},
            "bricks@38,15:0.262,-0.212:0": {"t":"bricks","i":38,"j":15,"dx":0.287,"dy":-0.212,"r":0,"w":125,"v":0.121},
            "sacks@38,15:-0.094,-0.4:0": {"t":"sacks","i":38,"j":15,"dx":-0.244,"dy":-0.287,"r":0,"h":600,"n":1,"v":0.377},
            "collapse@37,12:-0.4,-0.016:3": {"t":"collapse","i":37,"j":12,"dx":-0.4,"dy":-4.128,"r":3,"h":900,"n":1,"v":0.829},
            "bay@34,19:0.4,0:1": {"t":"bay","i":34,"j":19,"dx":0.4,"dy":-0.15,"r":1,"h":360},
            "bay@13,27:-0.4,0:3": {"t":"bay","i":13,"j":27,"dx":-0.4,"dy":-0.1,"r":3,"h":360},
            "bay@13,27:0,0.4:2": {"t":"bay","i":13,"j":27,"dx":0,"dy":0.488,"r":2,"h":360},
            "basket@33,16:0,-0.287:0": {"t":"basket","i":33,"j":16,"dx":0.1,"dy":-0.424,"r":0,"h":500,"n":2,"v":0.264},
            "chalk@32,16:0,-0.277:0": {"t":"chalk","i":32,"j":16,"dx":0.538,"dy":-0.277,"r":0,"v":0.406},
            "barrel_small@32,16:0,0.288:2": {"t":"barrel_small","i":32,"j":16,"dx":0.2,"dy":0.313,"r":2,"h":500,"n":2,"v":0.925},
            "barrel_small@32,16:0,-0.287:0": {"t":"barrel_small","i":32,"j":16,"dx":-0.15,"dy":-0.312,"r":0,"h":500,"n":2,"v":0.536},
            "flour_trail@31,16:0,0:0": {"t":"flour_trail","i":31,"j":16,"dx":0.262,"dy":0.15,"r":0,"v":0.681},
            "flour_trail@31,15:0,0:0": {"t":"flour_trail","i":31,"j":15,"dx":0.15,"dy":0,"r":0,"v":0.303},
            "sacks@31,15:0.288,0:1": {"t":"sacks","i":31,"j":15,"dx":0.251,"dy":0.213,"r":1,"h":500,"n":2,"v":0.377},
            "rubble@31,14:-0.287,0:3": {"t":"rubble","i":31,"j":14,"dx":-0.249,"dy":0.175,"r":3,"h":500,"n":2,"v":0.873},
            "sacks@31,14:0.288,0:1": {"t":"sacks","i":31,"j":14,"dx":0.213,"dy":0.275,"r":1,"h":500,"n":2,"v":0.134}
        },
        del: [
            "timber_arch@34,19:0.333,0:1"
        ],
        lightMod: {
            "L@38,15:330,400:170": {"i":38,"j":15,"dx":330,"dy":400,"h":200,"scale":1}
        },
        gates: {
            "tier1bQ3": {"lever":{"i":35,"j":26,"dir":3,"hidden":false}}
        }
    }
};
