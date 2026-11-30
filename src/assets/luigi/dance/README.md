# Dança descontraída do Luigi

**Recurso anterior, sem uso na página atual.** A chegada agora utiliza o joinha estático `Pera_Albedo.0225.png` do atlas `../luigi-journey-atlas.png`. Estes arquivos permanecem apenas como referência da versão anterior.

Ciclo composto com as quatro poses sorridentes e de mãos baixas de Luigi em **Paper Mario: Color Splash**, da **Nintendo**, indicadas pelo usuário. A sequência alterna pequenos passos e o olhar para os dois lados, sem as poses de susto, mãos próximas ao rosto ou salto da versão anterior.

- Fonte: https://www.spriters-resource.com/wii_u/papermariocolorsplash/asset/84039/
- Recurso publicado por **Random Talking Bush**.
- Folha original completa, sem alterações: `originals/ColorSplash-Luigi-sheet.png` (1751 × 3354).
- `frames.json` registra as coordenadas exatas dos quatro recortes e a ordem composta.

O atlas `color-splash-atlas.png` tem oito células de 192 × 272 px e duração de 1,6 s. A linha dos pés é compartilhada, com quatro pixels de margem inferior. Os desenhos não são redimensionados, espelhados ou redesenhados: as duas orientações vêm da própria folha. A escala de renderização continua igual à da caminhada.

Este ciclo é uma coreografia composta para a festa, não uma sequência de dança identificada no jogo. Para reconstruir o atlas, com Pillow instalado:

```sh
python scripts/prepare-luigi-dance.py
```

A dança começa na etapa final (98% do percurso). Compartilha o estado ativo do salão: pausa manual, movimento reduzido e suspensão por visibilidade também afetam Luigi. Ao voltar pelo scroll, o componente retoma o atlas de caminhada.
