import { TestBed } from '@angular/core/testing';
import { Escolha } from './escolha';

describe('Escolha', () => {
  let service: Escolha;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Escolha);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
