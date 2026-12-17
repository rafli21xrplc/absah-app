// UIX-02 measurement: shifts the API process's JavaScript clock so "now" starts at FAKE_NOW and keeps ticking
// (the HTTP Date header and Postgres now() stay real). Loaded with NODE_OPTIONS=--require, only by uix02-ukur.
const R = Date;
const delta = R.parse(process.env.FAKE_NOW) - R.now();
class F extends R {
  constructor(...a) {
    if (a.length === 0) super(R.now() + delta);
    else super(...a);
  }
  static now() {
    return R.now() + delta;
  }
}
globalThis.Date = F;
