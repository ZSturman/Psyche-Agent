| Model | Prompt | Correlation | Right direction | Avg. error | After 12 turns | Repeat spread | Blind match (control) | Different-profile gap | Words | First token | Tokens/s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| apple | app | 0.85 | 95% | 12 | 0.87 | 5 | – | 0.051 | 90 | 4.6 s | 27 |
| apple | v1 | 0.64 | 72% | 19 | – | 7 | – | 0.068 | 120 | 6.9 s | 26 |
| google/gemma-4-12b-qat | app | 0.92 | 100% | 10 | 0.92 | 1 | – | 0.064 | 161 | 1.3 s | 25 |
| google/gemma-4-12b-qat | scores-only | 0.96 | 100% | 6 | 0.94 | 1 | – | 0.061 | 129 | 2.1 s | 22 |
| google/gemma-4-12b-qat | v1 | 0.83 | 87% | 12 | 0.72 | 1 | – | 0.044 | 238 | 3.0 s | 28 |
