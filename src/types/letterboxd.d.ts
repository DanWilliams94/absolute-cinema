declare module "letterboxd" {
  const letterboxd: (username: string) => Promise<any>;
  export default letterboxd;
}
