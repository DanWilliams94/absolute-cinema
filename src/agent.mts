import { ChatOpenAI } from "@langchain/openai";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import getMyLetterboxdMovies from "./tools/get-letterboxd-movies.js";
import { StateGraph, MessagesAnnotation } from "@langchain/langgraph";
import {
  AIMessage,
  AIMessageChunk,
  HumanMessage,
} from "@langchain/core/messages";
import { RunnableConfig } from "@langchain/core/runnables";
import { concat } from "@langchain/core/utils/stream";

import "dotenv/config";

export async function runAgent() {
  const tools = [getMyLetterboxdMovies];
  const toolNode = new ToolNode(tools);

  const model = new ChatOpenAI({
    model: "gpt-4.1",
    temperature: 0,
  }).bindTools(tools);

  function shouldContinue({ messages }: typeof MessagesAnnotation.State) {
    const lastMessage = messages[messages.length - 1] as AIMessage;

    // If the LLM makes a tool call, then we route to the "tools" node
    if (lastMessage.tool_calls?.length) {
      return "continue";
    }
    // Otherwise, we stop (reply to the user) using the special "__end__" node
    return "end";
  }

  // Define the function that calls the model
  async function callModel(state: typeof MessagesAnnotation.State) {
    const response = await model.invoke(state.messages);

    // We return a list, because this will get added to the existing list
    return { messages: [response] };
  }

  // This is the new first - the first call of the model we want to explicitly hard-code some action
  const firstNode = async () => {
    return {
      messages: [
        new AIMessage({
          content: "",
          tool_calls: [
            {
              name: "get_my_letterboxd_movies",
              args: {
                username: "dannuzo",
              },
              id: "tool_abcd123",
            },
          ],
        }),
      ],
    };
  };

  // Define a new graph
  const workflow = new StateGraph(MessagesAnnotation)
    //nodes
    .addNode("first_node", firstNode)
    .addNode("agent", callModel)
    .addNode("tools", toolNode)
    //edges
    .addEdge("__start__", "first_node")
    .addEdge("first_node", "tools")
    .addEdge("tools", "agent")
    .addConditionalEdges("agent", shouldContinue, {
      continue: "tools",
      end: "__end__",
    });

  const app = workflow.compile();

  const result = await app.invoke({
    messages: [new HumanMessage("what movies do I like?")],
  });
  return result;
}
