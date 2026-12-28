| Model | Prompt | Correlation | Right direction | Avg. error | After 12 turns | Repeat spread | Blind match (control) | Different-profile gap | Words | First token | Tokens/s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| apple | app | 0.85 | 95% | 12 | 0.87 | 5 | 79% (40%) by qwen3.5-9b; 91% (60%) by gemma-4-12b-qat | 0.051 | 90 | 4.6 s | 27 |
| apple | v1 | 0.64 | 72% | 19 | – | 7 | 70% (40%) by qwen3.5-9b; 73% (40%) by gemma-4-12b-qat | 0.068 | 120 | 6.9 s | 26 |
| google/gemma-4-12b-qat | app | 0.92 | 100% | 10 | 0.92 | 1 | 91% (40%) by qwen3.5-9b; 92% (50%) by gemma-4-12b-qat | 0.064 | 161 | 1.3 s | 25 |
| google/gemma-4-12b-qat | scores-only | 0.96 | 100% | 6 | 0.94 | 1 | 79% (50%) by qwen3.5-9b; 88% (50%) by gemma-4-12b-qat | 0.061 | 129 | 2.1 s | 22 |
| google/gemma-4-12b-qat | v1 | 0.83 | 87% | 12 | 0.72 | 1 | 71% (33%) by qwen3.5-9b; 75% (67%) by gemma-4-12b-qat | 0.044 | 238 | 3.0 s | 28 |
| google/gemma-4-e4b | app | 0.83 | 100% | 14 | 0.90 | 2 | 83% (67%) by qwen3.5-9b; 88% (50%) by gemma-4-12b-qat | 0.018 | 281 | 0.8 s | 36 |
| qwen/qwen3-vl-8b | app | 0.86 | 96% | 12 | 0.90 | 1 | 68% (50%) by qwen3.5-9b; 58% (33%) by gemma-4-12b-qat | 0.019 | 158 | 1.5 s | 36 |
| qwen/qwen3.5-9b | app | 0.84 | 97% | 14 | 0.91 | 3 | 74% (20%) by qwen3.5-9b; 83% (50%) by gemma-4-12b-qat | 0.032 | 172 | 0.9 s | 51 |
