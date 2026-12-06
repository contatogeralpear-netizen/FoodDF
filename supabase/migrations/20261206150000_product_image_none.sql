-- Produto novo começa sem imagem de exemplo ('none'), em vez do hambúrguer.
alter table public.products alter column image set default 'none';
alter table public.products drop constraint if exists products_image_check;
alter table public.products
  add constraint products_image_check check (image in ('none','burger','meal','fries','combo','drink'));
