import React from "react";
export default function Landscape() {
  let seed = 13;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const repeat = (n, f) =>
    Array.from({ length: n }, (_, i) => <g key={i}>{f(i)}</g>);
  function wing(x, y, w, h, dome = false) {
    return (
      <g transform={`translate(${x} ${y})`}>
        <rect width={w} height={h} fill="#f7cd8f" />
        <rect width={w * 0.27} height={h} fill="#bd8558" />
        {repeat(Math.floor(h / 20), (j) => (
          <g transform={`translate(0 ${j * 20})`}>
            <path d={`M-2 0H${w + 2}v3H-2Z`} fill="#ffe6b3" />
            <path d={`M0 3H${w}`} stroke="#915c42" />
            {repeat(Math.floor(w / 10), (i) => (
              <path
                transform={`translate(${i * 10 + 3} 6)`}
                d="M0 11V4Q0 1 2.5 0Q5 1 5 4V11Z"
                fill={i % 4 === 2 ? "#865946" : "#364c43"}
              />
            ))}
          </g>
        ))}
        {repeat(w / 5, (i) => (
          <rect x={i * 5} y="-3" width="3" height="4" fill="#ffe1a6" />
        ))}
        {dome && (
          <g transform={`translate(${w / 2} 0) scale(${w / 40})`}>
            <path
              fill="#ffdda0"
              d="M-16 0V-16H16V0M-20-16Q-23-28 0-40Q23-28 20-16Z"
            />
            <path fill="#ca8e58" d="M-20-16Q-23-28 0-40Q-12-30-9-16Z" />
            <path d="M-22-16H22M0-39V-49" stroke="#ad7045" strokeWidth="2" />
            {repeat(4, (i) => (
              <path
                transform={`translate(${i * 8 - 15} -14)`}
                d="M0 14V4Q3-2 6 4V14"
                fill={"#374c40"}
              />
            ))}
          </g>
        )}
      </g>
    );
  }
  return (
    <svg
      className="land"
      viewBox="0 0 1100 200"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky">
          <stop stopColor="#27554c" />
          <stop offset=".55" stopColor="#9fb9a0" />
          <stop offset=".77" stopColor="#ffe1a5" />
          <stop offset="1" stopColor="#eaa76e" />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#083e35" />
          <stop offset=".28" stopColor="#0c463c" />
          <stop offset=".67" stopColor="#124f44" stopOpacity="0" />
        </linearGradient>
        <g id="palace">
          {wing(785, 106, 180, 40)}
          {wing(830, 83, 110, 60)}
          {wing(805, 81, 30, 60, true)}
          {wing(916, 69, 40, 80, true)}
          {wing(862, 60, 40, 80, true)}
          {wing(768, 95, 30, 60, true)}
          {wing(960, 93, 30, 60, true)}
          {wing(838, 101, 30, 40, true)}
          {wing(880, 101, 30, 40, true)}
          <path d="M747 137H1000V146H747" fill="#996e4c" />
          <path d="M740 138H1000" stroke="#ffe4ac" strokeWidth="3" />
        </g>
      </defs>
      <rect width="1100" height="200" fill="url(#sky)" />
      <circle cx="700" cy="66" r="34" fill="#fff5c5" />
      {repeat(3, (i) => (
        <path
          fill={["#bfab7d", "#789886", "#44796d"][i]}
          opacity=".85"
          d={
            "M0 150 " +
            Array.from(
              { length: 111 },
              (_, k) =>
                "L" +
                k * 10 +
                " " +
                (70 + i * 24 + Math.sin(k / 5 + i) * 18 + rand() * 7),
            ).join(" ") +
            " V150Z"
          }
        />
      ))}
      <rect y="144" width="1100" height="56" fill="#519487" />
      <use href="#palace" />
      <use
        href="#palace"
        transform="translate(0 246) scale(1 -.7)"
        opacity=".35"
      />
      {repeat(140, () => (
        <rect
          x={460 + rand() * 580}
          y={145 + rand() * 55}
          width={rand() * 60}
          height={rand() * 1.8}
          fill={rand() > 0.5 ? "#ffdd99" : "#114e42"}
          opacity=".38"
        />
      ))}
      {repeat(6, (i) => (
        <path
          transform={`translate(${555 + i * 17} ${36 + rand() * 36}) scale(${rand() + 0.45})`}
          d="M-6-3Q-2-3 0 0Q2-4 7-4"
          stroke="#274d40"
          fill="none"
        />
      ))}
      {repeat(100, (i) => {
        let x = i < 50 ? rand() * 610 : 960 + rand() * 160;
        return (
          <circle
            cx={x}
            cy={160 - (x > 960 ? (x - 960) * 0.48 : 0) - rand() * 24}
            r={rand() * 19 + 5}
            fill={i % 3 ? "#164f41" : "#29654d"}
          />
        );
      })}
      <path
        d="M0 200V125L560 139L650 200M910 200L1100 117V200"
        fill="#103f38"
      />
      {repeat(50, (i) => (
        <ellipse
          transform={`translate(${i < 25 ? 550 + rand() * 130 : 960 + rand() * 150} ${180 + rand() * 36}) rotate(${rand() * 150})`}
          rx="6"
          ry="23"
          fill={["#103f38", "#286453", "#427d60"][i % 3]}
        />
      ))}
      <rect width="1100" height="200" fill="url(#shade)" />
    </svg>
  );
}
