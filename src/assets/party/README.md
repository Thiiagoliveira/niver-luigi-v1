# Convidados da festa

Sprites originais de **Paper Mario: The Origami King**, personagem e jogo da **Nintendo**. Nenhum personagem foi redesenhado. Imagens e atlas são servidos localmente.

| Personagem | Referência | Publicação do recurso | Quadros selecionados |
| --- | --- | --- | --- |
| DJ Toad | https://www.spriters-resource.com/nintendo_switch/papermariotheorigamiking/asset/472785/ | Penky | `Toad - Sunglasses - Violet/Pera_Albedo.0033.png` a `.0044.png` |
| Blue Toad | https://www.spriters-resource.com/nintendo_switch/papermariotheorigamiking/asset/472789/ | Penky | `Toad - Sunglasses - Blue/Pera_Albedo.0045.png` a `.0056.png` |
| Professor Toad | https://www.spriters-resource.com/nintendo_switch/papermariotheorigamiking/asset/136446/ | Tanoo | Pasta `Dance`, poses 26, 28, 30, 29, 31, 27, 31, 29, 30, 28 |
| Emcee Shy Guy | https://www.spriters-resource.com/nintendo_switch/papermariotheorigamiking/asset/166682/ | DogToon64 | Seis poses frontais recortadas da folha original |

As seleções foram feitas após inspeção de folhas de contato. A pasta `originals/` de cada personagem preserva os arquivos utilizados; para o Emcee, preserva a folha completa. `frames.json` registra as origens e, no caso da folha única, as coordenadas exatas de recorte.

O preparo remove somente margens transparentes e centraliza os quadros em células com uma linha de base compartilhada. Não redimensiona ou altera as cores dos desenhos. Os quatro atlas têm dimensões de célula próprias, preservando as proporções de cada personagem.

Os ciclos do DJ, Blue e Emcee combinam poses originais compatíveis, com um balanço discreto de até 3 px e 1,5 grau. O Professor utiliza exclusivamente a pasta original de dança. Os ciclos não são uma reprodução de dados de animação do jogo.

Para reconstruir os atlas:

```sh
python -m pip install pillow
python scripts/prepare-party-sprites.py --sources .reference/party
```

A pasta de entrada precisa conter `dj/` (ZIP 472785 extraído), `blue/` (472789), `professor/` (136446) e `emcee.png` (166682). Essa referência de trabalho é ignorada pelo Git. Os atlas prontos e seus metadados já estão incluídos no projeto.
