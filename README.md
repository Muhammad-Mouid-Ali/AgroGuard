# AgroGuard

AgroGuard is a crop pest detection project that began as a university final year project (FYP). It identifies insects from photos and from the sounds they make.

This repository is maintained by [Muhammad Mouid Ali](https://github.com/Muhammad-Mouid-Ali), who trained the machine learning models. It contains the model training notebooks and, in [`agro-guard/`](agro-guard/README.md), the web application. The application began as the FYP team's code and has since been improved here.

**[Try the live demo](https://agro-guard-eight.vercel.app)**. It needs no account, and has sample photos to try.

## Models

| Task | Model | Dataset | Classes |
|---|---|---|---|
| Pest detection in images | YOLOv8n, 1024 px input | [IP102](https://github.com/xpwu95/IP102), in YOLO format | 33 groups merged from the original 102 |
| Insect classification from audio | EfficientNet-B0 on mel spectrograms | InsectSound1000, 165,982 clips | 12 species |

## Results

The image scores were measured again from the finished weights, at 1024 px with the square input the app uses. The audio scores come from the saved notebook output. They are **validation scores, not test scores**.

| Model | Result | Measured on |
|---|---|---|
| Image detection, 33 groups (used by the app) | mAP50 0.727, mAP50-95 0.442, precision 0.751, recall 0.669 | 1,329 validation images, all 50 epochs |
| Image detection, 102 classes, answers merged into the same 33 groups | mAP50 0.713, mAP50-95 0.439 | The same images |
| Image detection, 102 classes | mAP50 0.555, mAP50-95 0.347 | The same images |
| Audio classification, 12 species | 85.00% accuracy at epoch 21, then 66.17% at epoch 22 | Random 20% of clips, 30 epochs planned |

### Known limitations

- **No held-out test set.** The validation data was also used to choose the best checkpoint, so these scores are likely to be optimistic.
- **Possible leakage in the audio split.** Clips were split at random. Clips from the same recording session may be in both training and validation, which would inflate the accuracy.
- **Unstable audio training.** Accuracy fell by almost 19 points in one epoch after training was resumed. The checkpoint code also stores an outdated best score, so a resumed run can replace a better model with a worse one.
- **Fewer classes explain most of the higher score.** On the same 33 groups, the newer model is only slightly better than the 102-class one.
- **The audio model file is missing.** Sound detection in the app needs `BestAudioModel.pth`, which is not in this repository.
- **Incomplete logs.** The saved image notebook stops during epoch 39 of 50, although the run itself finished. The saved audio outputs show only epochs 21 and 22.
- **Not every class is a pest.** The audio classes include a bumblebee, a ladybird, a hoverfly and a predatory midge, which are beneficial. The image classes include a general butterfly group. The group called "Tiger Beetle" in training holds grape borer beetles, which are pests, so the app shows that name. A prediction should not be read as "pest found" for these.

## Notebooks

The notebooks were written for Kaggle and expect its dataset paths.

**Image detection** (`notebooks/image-detection/`)

| Notebook | Contents |
|---|---|
| `01_yolov8n_ip102_102_classes.ipynb` | Work on all 102 IP102 classes, with ground truth and prediction comparisons. The dataset photos have been removed from its saved output. |
| `02_yolov8n_ip102_33_classes.ipynb` | Merges the classes into 33 groups and trains YOLOv8n. Source of the image results above. |

**Audio classification** (`notebooks/audio-classification/`)

| Notebook | Contents |
|---|---|
| `01_efficientnet_first_attempt.ipynb` | First version. Stops with an error in the spectrogram masking step. |
| `02_efficientnet_dual_gpu_training.ipynb` | Fixes the error and trains on two GPUs. |
| `03_efficientnet_resumed_training.ipynb` | The same code with the resumed training output. Source of the audio results above. |
| `04_demo_clip_generation.ipynb` | Builds a 10-second demo clip for each species. |

## Origins and credits

AgroGuard was built as a team final year project. The original team repository is [mslahuddin/AgroGuard](https://github.com/mslahuddin/AgroGuard), and credit for the original application belongs to that team.

Mouid's part in the team project was training the machine learning models. The notebooks here are that work. The first version of `agro-guard/` was written by the team, and the commits after the import are later improvements.
