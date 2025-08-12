import { tool } from "@langchain/core/tools";
import axios from "axios";
import * as cheerio from "cheerio";
import { z } from "zod";

interface Movie {
  title: string;
  rating: number;
}

const inputSchema = z.object({
  username: z.string().describe("The username of the Letterboxd account."),
});

const getMyLetterboxdMovies = tool(
  async (input: unknown) => {
    const username = inputSchema.parse(input).username;
    const movies = await getLetterBoxdMovies(username);
    return JSON.stringify(movies);
  },
  {
    name: "get_my_letterboxd_movies",
    description: "Call to get the movies from my Letterboxd account.",
    schema: inputSchema,
  }
);

async function getLetterBoxdMovies(username: string) {
  let finishedPaging = false;
  let page = 1;
  let watchedMovies: Movie[] = [];
  while (!finishedPaging) {
    const url = `https://letterboxd.com/${username}/films/by/entry-rating/page/${page}`;
    const letterboxdResponse = await axios.get(url);
    const movieRatings = getMovieRatingsFromPage(letterboxdResponse.data);
    if (movieRatings.length === 0) {
      finishedPaging = true;
    } else {
      watchedMovies = watchedMovies.concat(movieRatings);
      page++;
    }
  }
  // some movies are not rated, so we need to filter them out
  return watchedMovies.filter((movie) => movie.rating > 0);
}

function getMovieRatingsFromPage(filmsHtml: string): Movie[] {
  let watchedMovies: Movie[] = [];
  const $ = cheerio.load(filmsHtml);
  $(".poster-container").each((index, element) => {
    const poster = $(element).find(".film-poster");
    const title = poster.attr("data-film-slug")!;
    const rating = $(element).find(".rating").text().length;
    watchedMovies.push({ title, rating: Number(rating) });
  });
  return watchedMovies;
}

export default getMyLetterboxdMovies;
