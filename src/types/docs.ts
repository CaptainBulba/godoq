export type DocIndex = Map<string, string[]>;

export type NamedPaths = {
  name: string;
  paths: string[];
};

export type GetDocInput = {
  path: string;
};
