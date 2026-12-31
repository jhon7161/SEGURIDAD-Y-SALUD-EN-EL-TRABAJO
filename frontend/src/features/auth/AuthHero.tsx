import { Brand } from '../../components/Brand';
import { PrimeClaim } from '../../components/PrimeClaim';

export function AuthHero() {
  return (
    <section className="auth-hero">
      <div className="auth-brand-lockup">
        <Brand />
        <PrimeClaim />
      </div>

      <div className="auth-hero-copy">
        <span className="eyebrow">Gestión humana · SG-SST · Nómina</span>
        <h1>
          Un lugar para
          <br />
          <em>cuidar a tu equipo.</em>
        </h1>
        <p>
          Gestiona la prevención, consulta evidencias y acompaña a las personas
          de tu empresa.
        </p>
      </div>
      <svg
        className="auth-landscape"
        viewBox="0 0 800 380"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sun" x2="0" y2="1">
            <stop stopColor="#ffda90" />
            <stop offset="1" stopColor="#ff976b" />
          </linearGradient>
          <linearGradient id="hill" x2="1" y2=".4">
            <stop stopColor="#16a79c" />
            <stop offset="1" stopColor="#066180" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="#b5f9eb" opacity=".24">
          {[110, 135, 165, 202].map((r) => (
            <circle key={r} cx="572" cy="189" r={r} />
          ))}
        </g>
        <circle cx="572" cy="189" r="83" fill="url(#sun)" />
        <path
          fill="#328b99"
          d="M0 158 124 99 218 162 254 146 416 223 501 190 552 208 764 97 800 109V380H0Z"
        />
        <path
          fill="url(#hill)"
          d="M0 194Q150 143 313 220T604 218L800 127V380H0Z"
        />
        <path
          fill="#094664"
          d="M0 246Q133 161 354 260T800 200V380H0Z"
        />
        <path
          fill="#082e49"
          d="M0 272Q111 349 413 288T800 266V380H0Z"
        />
        <path
          fill="#70e3cc"
          d="M537 212C350 243 611 254 444 274S204 313 311 380H436C225 310 442 303 513 281S427 242 537 212Z"
        />
        <path
          stroke="#d2fff1"
          strokeWidth="3"
          fill="none"
          d="M292 106l14 7 14-10m30-21 9 6 10-8m-110 64 9 4 9-7"
        />
      </svg>
    </section>
  );
}
