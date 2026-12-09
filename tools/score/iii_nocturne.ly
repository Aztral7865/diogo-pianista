\version "2.26.0"
#(set-global-staff-size 22)
\layout {
  \context { \Score \omit BarNumber \omit MetronomeMark }
  \context { \Staff \remove "Instrument_name_engraver" }
}
showFirstLength = { s8 s1.*1 }
\include "fontes/noct92.ly"
\paper {
  indent = 0 short-indent = 0 line-width = 150\mm ragged-right = ##f ragged-last = ##f
  print-page-number = ##f bookTitleMarkup = ##f scoreTitleMarkup = ##f
  oddHeaderMarkup = ##f evenHeaderMarkup = ##f oddFooterMarkup = ##f evenFooterMarkup = ##f
  system-count = 1
}
\header { tagline = ##f copyright = ##f }
