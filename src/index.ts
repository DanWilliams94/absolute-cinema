import { runAgent } from "./agent.mjs";
import getMyLetterboxdMovies from "./tools/get-letterboxd-movies.js";

const agentResult = await runAgent();

console.log(agentResult);
