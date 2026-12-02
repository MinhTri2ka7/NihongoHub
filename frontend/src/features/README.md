# `src/features`

Mỗi thư mục con sở hữu một feature và phải có `README.md` riêng mô tả trách nhiệm, luồng dữ liệu, state và cách kiểm chứng.

## Ranh giới thư mục trong feature

- `screens/`: màn hình chính của feature; điều phối state cục bộ và ghép component.
- `components/`: component tái sử dụng trong cùng feature; không coi đây là component dùng chung toàn ứng dụng.
- `hooks/`: custom hook của feature khi logic/state cần tái sử dụng trong nhiều component của feature.
- `services/`, `schemas/`, `types/`: thêm khi feature có API, validation hoặc hợp đồng dữ liệu riêng.
- `README.md`: ghi thiết kế và cấu trúc thật của feature.

Component dùng chung giữa nhiều feature, gồm layout/menu, thuộc `src/components/`; không import ngược từ feature.

Các feature hiện có: [Auth](./auth/README.md), [Dashboard](./dashboard/README.md), [Từ vựng](./vocabulary/README.md), [Quiz](./quiz/README.md).
