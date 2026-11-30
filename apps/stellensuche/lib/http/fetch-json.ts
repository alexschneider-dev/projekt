import { createFetchJson } from "@projekt/shared/http/fetch-json";
import { withBasePath } from "../constants/base-path";
import { ERROR_API } from "./errors";


export type { FetchJsonOptions } from "@projekt/shared/http/fetch-json";

export const fetchJson = createFetchJson(withBasePath, ERROR_API);
