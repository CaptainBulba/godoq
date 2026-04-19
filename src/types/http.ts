export type HttpSuccess = {
  status: number;
  text: string;
};

export type HttpError = {
  status: number;
  statusText: string;
};

export type NetworkError = {
  message: string;
};

export type FetchSuccess = {
  success: true;
  value: HttpSuccess;
};

export type FetchFailure = {
  success: false;
  error: HttpError | NetworkError;
};

export type FetchResult = FetchSuccess | FetchFailure;
